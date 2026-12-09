use crate::capture_graph::{
    CaptureConsumer, CaptureGraphError, CaptureGraphState, CaptureSource, CoverageGapReason,
};
use crate::config::{FeatureConfig, RewindCaptureMode, ScreenMemoryConfig};
use crate::native_screen::{
    self, NativeFullscreenBackend, DISK_SPACE_BLOCK_BYTES, MP4_RECORDING_MIME_TYPE,
    QUICKTIME_RECORDING_MIME_TYPE,
};
use chrono::{DateTime, Duration as ChronoDuration, Utc};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, HashMap, VecDeque};
use std::fs::{File, OpenOptions};
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicU8, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

const SCREEN_MEMORY_DIR: &str = "screen-memory";
const SCREEN_MEMORY_EVENT: &str = "clips:screen-memory-changed";
const SCREEN_MEMORY_EVENTS_JSONL: &str = "events.jsonl";
const MIN_SEGMENT_SECONDS: u64 = 15;
const MAX_SEGMENT_SECONDS: u64 = 30 * 60;
const MIN_RETENTION_HOURS: u32 = 1;
const MAX_RETENTION_HOURS: u32 = 24;
const MIN_MAX_BYTES: u64 = 100 * 1024 * 1024;
const MAX_MAX_BYTES: u64 = 1024 * 1024 * 1024 * 1024;
const ROTATOR_TICK: Duration = Duration::from_millis(500);
const EXCLUSION_POLL_INTERVAL: Duration = Duration::from_millis(250);
const CAPTURE_RECOVERY_RETRY_INITIAL_DELAY: Duration = Duration::from_secs(1);
const CAPTURE_RECOVERY_RETRY_MAX_DELAY: Duration = Duration::from_secs(30);
const EXCLUSION_GATE_TAINTED: u8 = 0b01;
const CAPTURE_MODE_CHANGE_START_RESERVED: u64 = 0b1;
const EXCLUSION_MARKERS_IN_FLIGHT_INCREMENT: u64 = 0b10;
const EXCLUSION_MARKERS_IN_FLIGHT_MASK: u64 = 0xFFFF << 1;
const CAPTURE_START_GATE_GENERATION_INCREMENT: u64 = 1 << 17;
const CAPTURE_START_GATE_GENERATION_MASK: u64 = !(CAPTURE_START_GATE_GENERATION_INCREMENT - 1);
const SCREEN_MEMORY_MCP_NAME: &str = "clips-screen-memory";
const RETENTION_SWEEP_INTERVAL: Duration = Duration::from_secs(10 * 60);
/// How long a segment waits to try transcribing again after the local model
/// turned it away because a meeting's runs hold the other model.
const TRANSCRIPT_RETRY_AFTER: Duration = Duration::from_secs(60);
static SEGMENT_COUNTER: AtomicU64 = AtomicU64::new(0);

#[derive(Default)]
pub struct ScreenMemoryState {
    inner: Mutex<ScreenMemoryRuntime>,
    indexing: Mutex<()>,
    transition: Mutex<()>,
    // Pruning rewrites the event log through a temporary file, so an append that lands
    // between its read and its rename would be lost.
    event_log: Mutex<()>,
    // A rebuild reads history and then writes its manifest; a Clear History landing between
    // those steps would have the manifest restore what it removed.
    chapters: Mutex<()>,
    history_clear: HistoryClearGate,
    // Exclusion markers increment before locking `inner`; the reservation CAS
    // orders replacement starts against those immediate markers.
    capture_start_gate: Arc<AtomicU64>,
    exclusion_applied_generation: AtomicU64,
    // Wakes a transcript worker waiting out deferred jobs when a new job
    // arrives, so the new one does not wait behind them.
    transcript_wake: Condvar,
}

// A segment finalized outside `transition` holds `writes` while it persists, and Clear History
// holds it for its whole removal. The segment either lands before the clear can remove it, or
// sees the new generation and discards itself.
#[derive(Default)]
struct HistoryClearGate {
    generation: AtomicU64,
    writes: Mutex<()>,
}

impl HistoryClearGate {
    fn generation(&self) -> u64 {
        self.generation.load(Ordering::Acquire)
    }

    fn begin_clear(&self) -> Result<MutexGuard<'_, ()>, String> {
        let writes = self.writes.lock().map_err(|error| error.to_string())?;
        self.generation.fetch_add(1, Ordering::AcqRel);
        Ok(writes)
    }

    fn lock_unless_cleared(&self, generation: u64) -> Result<Option<MutexGuard<'_, ()>>, String> {
        let writes = self.writes.lock().map_err(|error| error.to_string())?;
        Ok((self.generation() == generation).then_some(writes))
    }
}

// Pruning and consumers decide under this one record, so a pin and a deletion cannot each act
// on a decision the other has already overturned. A user's explicit delete or Clear History
// deliberately ignores it: their request to erase history outranks a consumer, which then
// fails on its next read.
#[derive(Default)]
struct SegmentReservations {
    pins: HashMap<String, BTreeSet<String>>,
    deleting: BTreeSet<String>,
}

impl SegmentReservations {
    fn reserve(&mut self, segment_id: &str, pin_id: &str) -> Result<(), String> {
        if self.deleting.contains(segment_id) {
            return Err(format!("Rewind segment {segment_id} is being deleted."));
        }
        self.pins
            .entry(segment_id.to_owned())
            .or_default()
            .insert(pin_id.to_owned());
        Ok(())
    }

    fn release(&mut self, segment_id: &str, pin_id: &str) {
        if let Some(pins) = self.pins.get_mut(segment_id) {
            pins.remove(pin_id);
            if pins.is_empty() {
                self.pins.remove(segment_id);
            }
        }
    }

    fn claim_for_deletion(&mut self, segment_id: &str) -> bool {
        !self.pins.contains_key(segment_id) && self.deleting.insert(segment_id.to_owned())
    }

    fn finish_deletion(&mut self, segment_id: &str) {
        self.deleting.remove(segment_id);
    }
}

#[derive(Default)]
struct ScreenMemoryRuntime {
    active: Option<ActiveScreenMemorySegment>,
    suspended_active: Option<SuspendedScreenMemorySegment>,
    worker_stop: Option<Arc<AtomicBool>>,
    rewind_lease_id: Option<String>,
    exclusion_active: bool,
    exclusion_gap: Option<ActiveExclusionGap>,
    temporary_audio_consumers: HashMap<String, TemporaryAudioConsumer>,
    last_error: Option<String>,
    ocr_queue: VecDeque<ScreenMemoryOcrJob>,
    ocr_worker_running: bool,
    ocr_active_segment: Option<String>,
    ocr_cancelled_segments: BTreeSet<String>,
    transcript_queue: VecDeque<ScreenMemoryTranscriptJob>,
    transcript_worker_running: bool,
    transcript_active_segment: Option<String>,
    transcript_cancelled_segments: BTreeSet<String>,
    segment_reservations: SegmentReservations,
}

struct ActiveExclusionGap {
    started_at: Instant,
    sources: Vec<CaptureSource>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum FailedModeChangeRecovery {
    KeepActive,
    StopActive,
}

fn active_exclusion_gap(
    started_at: Instant,
    capture_mode: RewindCaptureMode,
) -> ActiveExclusionGap {
    ActiveExclusionGap {
        started_at,
        sources: requested_sources(capture_mode),
    }
}

fn merge_exclusion_gaps(
    earlier: Option<ActiveExclusionGap>,
    later: ActiveExclusionGap,
) -> ActiveExclusionGap {
    let Some(earlier) = earlier else {
        return later;
    };
    let mut sources: BTreeSet<_> = earlier.sources.into_iter().collect();
    sources.extend(later.sources);
    ActiveExclusionGap {
        started_at: earlier.started_at.min(later.started_at),
        sources: sources.into_iter().collect(),
    }
}

fn begin_exclusion_gap(
    runtime: &mut ScreenMemoryRuntime,
    started_at: Instant,
    capture_mode: RewindCaptureMode,
) {
    runtime.exclusion_active = true;
    runtime.exclusion_gap = Some(merge_exclusion_gaps(
        runtime.exclusion_gap.take(),
        active_exclusion_gap(started_at, capture_mode),
    ));
}

fn failed_mode_change_recovery(
    active_mode: RewindCaptureMode,
    requested_mode: RewindCaptureMode,
) -> FailedModeChangeRecovery {
    match (active_mode, requested_mode) {
        (RewindCaptureMode::VisualsAudio, RewindCaptureMode::Visuals) => {
            FailedModeChangeRecovery::StopActive
        }
        _ => FailedModeChangeRecovery::KeepActive,
    }
}

fn capture_mode_change_start_allowed(
    exclusion_active: bool,
    active_exclusion_tainted: bool,
    expected_generation: u64,
    observed_generation: u64,
    applied_generation: u64,
    markers_in_flight: bool,
) -> bool {
    !exclusion_active
        && !active_exclusion_tainted
        && !markers_in_flight
        && expected_generation == observed_generation
        && observed_generation == applied_generation
}

fn exclusion_is_tainted(state: &AtomicU8) -> bool {
    state.load(Ordering::SeqCst) & EXCLUSION_GATE_TAINTED != 0
}

fn mark_exclusion_tainted(state: &AtomicU8) {
    state.fetch_or(EXCLUSION_GATE_TAINTED, Ordering::SeqCst);
}

fn mark_exclusion_observed(state: &ScreenMemoryState) -> u64 {
    let previous = state.capture_start_gate.fetch_add(
        CAPTURE_START_GATE_GENERATION_INCREMENT | EXCLUSION_MARKERS_IN_FLIGHT_INCREMENT,
        Ordering::SeqCst,
    );
    previous.wrapping_add(CAPTURE_START_GATE_GENERATION_INCREMENT)
        & CAPTURE_START_GATE_GENERATION_MASK
}

fn capture_start_generation(gate: u64) -> u64 {
    gate & CAPTURE_START_GATE_GENERATION_MASK
}

fn exclusion_markers_in_flight(gate: u64) -> bool {
    gate & EXCLUSION_MARKERS_IN_FLIGHT_MASK != 0
}

fn mark_exclusion_applied(state: &ScreenMemoryState, generation: u64) {
    state
        .exclusion_applied_generation
        .fetch_max(generation, Ordering::SeqCst);
    state
        .capture_start_gate
        .fetch_sub(EXCLUSION_MARKERS_IN_FLIGHT_INCREMENT, Ordering::SeqCst);
}

struct CaptureModeChangeStartReservation {
    gate: Arc<AtomicU64>,
    generation: u64,
    released: bool,
}

impl CaptureModeChangeStartReservation {
    fn exclusion_observed_since_reservation(&self, state: &ScreenMemoryState) -> bool {
        let gate_before = state.capture_start_gate.load(Ordering::SeqCst);
        let applied = state.exclusion_applied_generation.load(Ordering::SeqCst);
        let gate_after = state.capture_start_gate.load(Ordering::SeqCst);
        capture_start_generation(gate_before) != self.generation
            || capture_start_generation(gate_after) != self.generation
            || exclusion_markers_in_flight(gate_before)
            || exclusion_markers_in_flight(gate_after)
            || applied != capture_start_generation(gate_after)
    }

    fn release_if_clear(&mut self, state: &ScreenMemoryState) -> bool {
        let current = state.capture_start_gate.load(Ordering::SeqCst);
        if capture_start_generation(current) != self.generation
            || exclusion_markers_in_flight(current)
            || state.exclusion_applied_generation.load(Ordering::SeqCst) != self.generation
        {
            return false;
        }
        if self
            .gate
            .compare_exchange(
                current,
                current & !CAPTURE_MODE_CHANGE_START_RESERVED,
                Ordering::SeqCst,
                Ordering::SeqCst,
            )
            .is_err()
        {
            return false;
        }
        self.released = true;
        true
    }
}

impl Drop for CaptureModeChangeStartReservation {
    fn drop(&mut self) {
        if !self.released {
            self.gate
                .fetch_and(!CAPTURE_MODE_CHANGE_START_RESERVED, Ordering::SeqCst);
        }
    }
}

fn start_capture_mode_change_if_allowed<T>(
    start_allowed: bool,
    expected_generation: u64,
    state: &ScreenMemoryState,
    start: impl FnOnce() -> T,
) -> Option<(T, CaptureModeChangeStartReservation)> {
    if !start_allowed {
        return None;
    }

    let current = state.capture_start_gate.load(Ordering::SeqCst);
    if current & CAPTURE_MODE_CHANGE_START_RESERVED != 0
        || exclusion_markers_in_flight(current)
        || capture_start_generation(current) != expected_generation
        || state.exclusion_applied_generation.load(Ordering::SeqCst) != expected_generation
        || state
            .capture_start_gate
            .compare_exchange(
                current,
                current | CAPTURE_MODE_CHANGE_START_RESERVED,
                Ordering::SeqCst,
                Ordering::SeqCst,
            )
            .is_err()
    {
        return None;
    }

    let reservation = CaptureModeChangeStartReservation {
        gate: Arc::clone(&state.capture_start_gate),
        generation: expected_generation,
        released: false,
    };
    Some((start(), reservation))
}

struct TemporaryAudioConsumer {
    graph_lease_id: String,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct TemporaryAudioLease {
    owner_id: String,
}

struct ActiveScreenMemorySegment {
    id: String,
    path: PathBuf,
    mime_type: &'static str,
    backend: NativeFullscreenBackend,
    started_at: Instant,
    started_at_iso: String,
    width: Option<u32>,
    height: Option<u32>,
    capture_mode: RewindCaptureMode,
    /// The cadence profile this producer was started with. An attached Clip
    /// can raise the live rate; this stays the passive profile it returns to.
    capture_profile: native_screen::NativeCaptureProfile,
    exclusion_state: Arc<AtomicU8>,
    graph_epoch_id: String,
    graph_started_elapsed_ms: u64,
}

struct SuspendedScreenMemorySegment {
    active: ActiveScreenMemorySegment,
    ended_at: Instant,
    ended_at_iso: String,
}

#[derive(Clone)]
struct ScreenMemoryOcrJob {
    segment: ScreenMemorySegmentMetadata,
    sample_interval_seconds: u64,
}

#[derive(Clone)]
struct ScreenMemoryTranscriptJob {
    segment: ScreenMemorySegmentMetadata,
    /// Set when the job was deferred: the worker passes over it until then.
    not_before: Option<Instant>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenMemorySegmentMetadata {
    pub id: String,
    pub path: PathBuf,
    pub file_name: String,
    pub mime_type: String,
    pub started_at: String,
    pub ended_at: String,
    pub duration_ms: u128,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub bytes: u64,
    #[serde(default)]
    pub system_audio_path: Option<PathBuf>,
    #[serde(default)]
    pub microphone_path: Option<PathBuf>,
    pub corrupt: bool,
    pub error: Option<String>,
    #[serde(default)]
    pub capture_mode: RewindCaptureMode,
    #[serde(default)]
    pub exclusion_tainted: bool,
    #[serde(default)]
    pub graph_epoch_id: Option<String>,
    #[serde(default)]
    pub graph_started_elapsed_ms: u64,
    #[serde(default)]
    pub graph_ended_elapsed_ms: u64,
}

fn audio_sidecar_path(video_path: &Path, source: &str) -> PathBuf {
    let stem = video_path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("segment");
    video_path.with_file_name(format!("{stem}.{source}.wav"))
}

fn existing_audio_sidecars(
    video_path: &Path,
    mode: RewindCaptureMode,
) -> (Option<PathBuf>, Option<PathBuf>) {
    if mode != RewindCaptureMode::VisualsAudio {
        return (None, None);
    }
    let system = audio_sidecar_path(video_path, "system");
    let microphone = audio_sidecar_path(video_path, "microphone");
    (
        system.exists().then_some(system),
        microphone.exists().then_some(microphone),
    )
}

fn media_unit_bytes(video_path: &Path, system: Option<&Path>, microphone: Option<&Path>) -> u64 {
    [Some(video_path), system, microphone]
        .into_iter()
        .flatten()
        .filter_map(|path| std::fs::metadata(path).ok().map(|metadata| metadata.len()))
        .fold(0u64, u64::saturating_add)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenMemoryEvent {
    pub captured_at: String,
    pub app_name: Option<String>,
    pub window_title: Option<String>,
    pub bundle_id: Option<String>,
    pub source: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub coverage_gap_reason: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub accessibility: Option<crate::accessibility::AccessibilityFingerprint>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenMemoryQueryResult {
    pub query: Option<String>,
    pub minutes: u64,
    pub events: Vec<ScreenMemoryEvent>,
    pub segments: Vec<ScreenMemorySegmentMetadata>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum ScreenMemoryRuntimeState {
    Disabled,
    Idle,
    Recording,
    Paused,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenMemoryActiveSegment {
    pub id: String,
    pub path: PathBuf,
    pub mime_type: String,
    pub started_at: String,
    pub duration_ms: u128,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub capture_mode: RewindCaptureMode,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenMemoryStatus {
    pub available: bool,
    pub state: ScreenMemoryRuntimeState,
    pub config: ScreenMemoryConfig,
    pub storage_dir: PathBuf,
    pub active_segment: Option<ScreenMemoryActiveSegment>,
    pub recent_segments: Vec<ScreenMemorySegmentMetadata>,
    pub last_error: Option<String>,
    pub exclusion_active: bool,
    pub coverage: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenMemoryDeleteResult {
    pub deleted_segments: usize,
    pub deleted_bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenMemoryExportFile {
    pub path: String,
    pub file_name: String,
    pub bytes: u64,
    pub mime_type: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenMemoryExportResult {
    pub folder_path: String,
    pub files: Vec<ScreenMemoryExportFile>,
}

pub fn sync_from_config(app: &AppHandle, feature_config: &FeatureConfig) {
    let config = normalize_screen_memory_config(feature_config.screen_memory.clone());
    if !config.enabled || config.paused {
        if let Err(err) = stop_active_segment(app) {
            record_error(app, err);
        }
        return;
    }

    let effective_mode = effective_capture_mode(app, config.capture_mode);
    let mode_changed_while_active = app
        .try_state::<ScreenMemoryState>()
        .and_then(|state| {
            state
                .inner
                .lock()
                .ok()
                .and_then(|runtime| runtime.active.as_ref().map(|active| active.capture_mode))
        })
        .is_some_and(|active_mode| active_mode != effective_mode);
    if mode_changed_while_active {
        if let Err(err) = rotate_segment(app, &config) {
            record_error(app, err);
        }
        return;
    }

    if let Err(err) = ensure_running(app, &config) {
        record_error(app, err);
    }
}

/// Apply a changed `rewindPassiveFiveFps` flag to the running producer. The
/// change is a stop/start transition, so it waits while Rewind is off, paused,
/// suspended for another capture, or shared with an explicit Clip; the Clip's
/// release, the next rotation, or the next start applies it instead.
pub(crate) fn sync_remote_capture_profile(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    let config = normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
    if !config.enabled || config.paused || crate::rewind_capture_suspension::is_active(app) {
        return Ok(());
    }
    let current = {
        let runtime = state.inner.lock().map_err(|error| error.to_string())?;
        let Some(active) = runtime.active.as_ref() else {
            return Ok(());
        };
        if !capture_profile_transition_due(app, active) {
            return Ok(());
        }
        active.capture_profile
    };
    crate::logfile::diagnostic(&format!(
        "[capture-profile] remote flag transition current={} desired={}",
        current.name(),
        desired_capture_profile().name()
    ));
    rotate_segment_inner(app, &config)
}

/// The profile a newly started passive Rewind producer uses.
fn desired_capture_profile() -> native_screen::NativeCaptureProfile {
    native_screen::NativeCaptureProfile::rewind(
        crate::remote_flags::current().rewind_passive_five_fps,
    )
}

/// The profile a Rewind producer starts at now. While an explicit Clip is
/// prepared or recording, a new producer (an audio upgrade, a mode change)
/// starts at the ordinary rate, never the passive one: the Clip, or a Clip
/// built from pinned Rewind segments, may depend on it. The post-Clip sync or
/// the next rotation moves it to the passive profile afterwards.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn starting_capture_profile(app: &AppHandle) -> native_screen::NativeCaptureProfile {
    starting_capture_profile_decision(desired_capture_profile(), || {
        crate::rewind_clip::is_prepared_or_active(app)
    })
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn starting_capture_profile_decision(
    desired: native_screen::NativeCaptureProfile,
    clip_attached: impl FnOnce() -> bool,
) -> native_screen::NativeCaptureProfile {
    let ordinary = native_screen::NativeCaptureProfile::rewind(false);
    if desired != ordinary && clip_attached() {
        ordinary
    } else {
        desired
    }
}

/// Whether the running producer should be replaced to reach the flag's
/// profile now. Never while an explicit Clip shares it: the Clip's own demand
/// sets the live rate, and replacing the producer would cut its recording.
/// The producer's own cadence demand is checked as well as the Clip slots:
/// demand is acquired under Screen Memory's transition lock, which every
/// caller holds, so it cannot change during this check.
fn capture_profile_transition_due(app: &AppHandle, active: &ActiveScreenMemorySegment) -> bool {
    capture_profile_transition_decision(
        active.capture_profile,
        desired_capture_profile(),
        || active.backend.has_cadence_demand(),
        || crate::rewind_clip::is_prepared_or_active(app),
    )
}

fn capture_profile_transition_decision(
    current: native_screen::NativeCaptureProfile,
    desired: native_screen::NativeCaptureProfile,
    cadence_demand_held: impl FnOnce() -> bool,
    clip_attached: impl FnOnce() -> bool,
) -> bool {
    current != desired && !cadence_demand_held() && !clip_attached()
}

#[tauri::command]
pub async fn screen_memory_status(app: AppHandle) -> Result<ScreenMemoryStatus, String> {
    build_status(&app)
}

#[tauri::command]
pub async fn screen_memory_configure(
    app: AppHandle,
    config: ScreenMemoryConfig,
) -> Result<ScreenMemoryStatus, String> {
    let mut feature_config = crate::config::feature_config(&app);
    feature_config.screen_memory = normalize_screen_memory_config(config);
    crate::config::set_feature_config(app.clone(), feature_config).await?;
    build_status(&app)
}

#[tauri::command]
pub async fn screen_memory_start(app: AppHandle) -> Result<ScreenMemoryStatus, String> {
    let mut feature_config = crate::config::feature_config(&app);
    let previous_screen_memory = feature_config.screen_memory.clone();
    feature_config.screen_memory.enabled = true;
    feature_config.screen_memory.paused = false;
    feature_config.screen_memory = normalize_screen_memory_config(feature_config.screen_memory);
    crate::config::set_feature_config(app.clone(), feature_config).await?;
    let status = match build_status(&app) {
        Ok(status) => status,
        Err(error) => {
            return Err(rollback_screen_memory_start(&app, &previous_screen_memory, error).await);
        }
    };
    if let Some(error) =
        screen_memory_start_error(&status, crate::rewind_capture_suspension::is_active(&app))
    {
        return Err(rollback_screen_memory_start(&app, &previous_screen_memory, error).await);
    }
    Ok(status)
}

async fn rollback_screen_memory_start(
    app: &AppHandle,
    previous: &ScreenMemoryConfig,
    error: String,
) -> String {
    let mut current_config = crate::config::feature_config(app);
    restore_screen_memory_start_config(&mut current_config.screen_memory, previous);
    match crate::config::set_feature_config(app.clone(), current_config).await {
        Ok(()) => error,
        Err(rollback_error) => {
            format!("{error}; restoring the previous Rewind setting also failed: {rollback_error}")
        }
    }
}

fn screen_memory_start_error(
    status: &ScreenMemoryStatus,
    capture_suspended: bool,
) -> Option<String> {
    if capture_suspended {
        return None;
    }
    (status.config.enabled
        && !status.config.paused
        && status.active_segment.is_none()
        && !status.exclusion_active)
        .then(|| {
            status
                .last_error
                .clone()
                .unwrap_or_else(|| "Rewind did not start recording.".to_string())
        })
}

fn restore_screen_memory_start_config(
    current: &mut ScreenMemoryConfig,
    previous: &ScreenMemoryConfig,
) {
    current.enabled = previous.enabled;
    current.paused = previous.paused;
}

#[tauri::command]
pub async fn screen_memory_pause(app: AppHandle) -> Result<ScreenMemoryStatus, String> {
    let mut feature_config = crate::config::feature_config(&app);
    feature_config.screen_memory.enabled = true;
    feature_config.screen_memory.paused = true;
    feature_config.screen_memory = normalize_screen_memory_config(feature_config.screen_memory);
    crate::config::set_feature_config(app.clone(), feature_config).await?;
    append_event(&app, coverage_gap_event("user-paused"));
    let _ = refresh_rewind_chapters(&app);
    build_status(&app)
}

#[tauri::command]
pub async fn screen_memory_stop(app: AppHandle) -> Result<ScreenMemoryStatus, String> {
    let mut feature_config = crate::config::feature_config(&app);
    feature_config.screen_memory.enabled = false;
    feature_config.screen_memory.paused = false;
    feature_config.screen_memory = normalize_screen_memory_config(feature_config.screen_memory);
    crate::config::set_feature_config(app.clone(), feature_config).await?;
    append_event(&app, coverage_gap_event("user-disabled"));
    let _ = refresh_rewind_chapters(&app);
    build_status(&app)
}

#[tauri::command]
pub async fn screen_memory_recent_segments(
    app: AppHandle,
    limit: Option<usize>,
) -> Result<Vec<ScreenMemorySegmentMetadata>, String> {
    recent_segments(&app, limit)
}

#[tauri::command]
pub async fn screen_memory_query(
    app: AppHandle,
    query: Option<String>,
    minutes: Option<u64>,
    limit: Option<usize>,
) -> Result<ScreenMemoryQueryResult, String> {
    query_screen_memory(&app, query, minutes.unwrap_or(30), limit.unwrap_or(40))
}

#[tauri::command]
pub async fn screen_memory_delete_all(app: AppHandle) -> Result<ScreenMemoryStatus, String> {
    let _ = screen_memory_delete(app.clone(), None).await?;
    build_status(&app)
}

#[tauri::command]
pub async fn screen_memory_export_recent(
    app: AppHandle,
    minutes: Option<u64>,
) -> Result<ScreenMemoryExportResult, String> {
    export_recent(&app, minutes.unwrap_or(5))
}

#[tauri::command]
pub async fn screen_memory_open_folder(app: AppHandle) -> Result<(), String> {
    let dir = screen_memory_dir(&app)?;
    crate::clips::open_local_recording_folder(dir.to_string_lossy().to_string())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenMemoryAgentConnectionStatus {
    pub client: String,
    pub configured: bool,
    pub config_path: String,
    pub store_dir: String,
}

fn home_dir() -> Result<PathBuf, String> {
    std::env::var_os("HOME")
        .map(PathBuf::from)
        .ok_or_else(|| "Could not resolve the current user's home directory.".to_string())
}

fn toml_quote(value: &str) -> String {
    format!("\"{}\"", value.replace('\\', "\\\\").replace('"', "\\\""))
}

fn codex_screen_memory_block(store_dir: &Path) -> String {
    let args = [
        "-y",
        "@agent-native/core@latest",
        "mcp",
        "screen-memory",
        "--dir",
        &store_dir.to_string_lossy(),
    ];
    format!(
        "[mcp_servers.\"{SCREEN_MEMORY_MCP_NAME}\"]\ncommand = \"npx\"\nargs = [{}]\n",
        args.iter()
            .map(|arg| toml_quote(arg))
            .collect::<Vec<_>>()
            .join(", ")
    )
}

fn table_header(line: &str) -> Option<&str> {
    let trimmed = line.trim();
    if !trimmed.starts_with('[') {
        return None;
    }
    let end = trimmed.find(']')?;
    Some(trimmed[1..end].trim())
}

fn is_screen_memory_table(header: &str) -> bool {
    header == format!("mcp_servers.\"{SCREEN_MEMORY_MCP_NAME}\"")
        || header == format!("mcp_servers.{SCREEN_MEMORY_MCP_NAME}")
        || header.starts_with(&format!("mcp_servers.\"{SCREEN_MEMORY_MCP_NAME}\"."))
        || header.starts_with(&format!("mcp_servers.{SCREEN_MEMORY_MCP_NAME}."))
}

fn replace_codex_screen_memory_block(existing: &str, block: &str) -> String {
    let lines = existing.lines().collect::<Vec<_>>();
    let mut kept = Vec::new();
    let mut index = 0;
    while index < lines.len() {
        if table_header(lines[index]).is_some_and(is_screen_memory_table) {
            index += 1;
            while index < lines.len() && table_header(lines[index]).is_none() {
                index += 1;
            }
            continue;
        }
        kept.push(lines[index]);
        index += 1;
    }
    let base = kept.join("\n").trim_end().to_string();
    if base.is_empty() {
        format!("{block}\n")
    } else {
        format!("{base}\n\n{block}\n")
    }
}

fn write_atomic(path: &Path, contents: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|err| format!("Could not create {}: {err}", parent.display()))?;
    }
    let temporary = path.with_extension(format!("tmp-{}", std::process::id()));
    std::fs::write(&temporary, contents)
        .map_err(|err| format!("Could not write {}: {err}", temporary.display()))?;
    std::fs::rename(&temporary, path)
        .map_err(|err| format!("Could not replace {}: {err}", path.display()))
}

fn agent_connection_config_path(client: &str) -> Result<PathBuf, String> {
    let home = home_dir()?;
    match client {
        "codex" => Ok(home.join(".codex/config.toml")),
        "claude-code" => Ok(home.join(".claude.json")),
        _ => Err("Supported agents are Codex and Claude Code.".to_string()),
    }
}

fn install_agent_connection(client: &str, store_dir: &Path) -> Result<PathBuf, String> {
    let config_path = agent_connection_config_path(client)?;
    if client == "codex" {
        let existing = std::fs::read_to_string(&config_path).unwrap_or_default();
        let next =
            replace_codex_screen_memory_block(&existing, &codex_screen_memory_block(store_dir));
        write_atomic(&config_path, next.as_bytes())?;
    } else {
        let mut root = std::fs::read_to_string(&config_path)
            .ok()
            .and_then(|value| serde_json::from_str::<serde_json::Value>(&value).ok())
            .unwrap_or_else(|| serde_json::json!({}));
        let object = root
            .as_object_mut()
            .ok_or_else(|| format!("{} is not a JSON object.", config_path.display()))?;
        let servers = object
            .entry("mcpServers")
            .or_insert_with(|| serde_json::json!({}))
            .as_object_mut()
            .ok_or_else(|| "Claude Code mcpServers is not a JSON object.".to_string())?;
        servers.insert(
            SCREEN_MEMORY_MCP_NAME.to_string(),
            serde_json::json!({
                "command": "npx",
                "args": [
                    "-y",
                    "@agent-native/core@latest",
                    "mcp",
                    "screen-memory",
                    "--dir",
                    store_dir.to_string_lossy()
                ]
            }),
        );
        let bytes = serde_json::to_vec_pretty(&root)
            .map_err(|err| format!("Could not encode Claude Code configuration: {err}"))?;
        write_atomic(&config_path, &bytes)?;
    }
    Ok(config_path)
}

#[tauri::command]
pub async fn screen_memory_install_agent_connection(
    app: AppHandle,
    client: String,
) -> Result<ScreenMemoryAgentConnectionStatus, String> {
    let store_dir = screen_memory_dir(&app)?;
    let config_path = install_agent_connection(&client, &store_dir)?;
    Ok(ScreenMemoryAgentConnectionStatus {
        client,
        configured: true,
        config_path: config_path.to_string_lossy().to_string(),
        store_dir: store_dir.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub async fn screen_memory_delete(
    app: AppHandle,
    segment_id: Option<String>,
) -> Result<ScreenMemoryDeleteResult, String> {
    if let Some(segment_id) = segment_id
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        stop_active_segment_if_matches(&app, segment_id)?;
        let result = delete_segment(&app, segment_id)?;
        let _ = app.emit(SCREEN_MEMORY_EVENT, ());
        return Ok(result);
    }

    let mut feature_config = crate::config::feature_config(&app);
    feature_config.screen_memory.enabled = false;
    feature_config.screen_memory.paused = false;
    crate::config::set_feature_config(app.clone(), feature_config).await?;

    let result = delete_all_segments(&app)?;
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    Ok(result)
}

fn normalize_screen_memory_config(mut config: ScreenMemoryConfig) -> ScreenMemoryConfig {
    config.retention_hours = config
        .retention_hours
        .clamp(MIN_RETENTION_HOURS, MAX_RETENTION_HOURS);
    config.max_bytes = config.max_bytes.clamp(MIN_MAX_BYTES, MAX_MAX_BYTES);
    config.segment_seconds = config
        .segment_seconds
        .clamp(MIN_SEGMENT_SECONDS, MAX_SEGMENT_SECONDS);
    config.sample_interval_seconds = config
        .sample_interval_seconds
        .clamp(1, config.segment_seconds);
    config.excluded_bundle_ids = normalize_excluded_bundle_ids(config.excluded_bundle_ids);
    config
}

fn normalize_excluded_bundle_ids(bundle_ids: Vec<String>) -> Vec<String> {
    let mut normalized = bundle_ids
        .into_iter()
        .map(|bundle_id| bundle_id.trim().to_ascii_lowercase())
        .filter(|bundle_id| !bundle_id.is_empty())
        .collect::<Vec<_>>();
    normalized.sort();
    normalized.dedup();
    normalized
}

fn screen_memory_available() -> bool {
    #[cfg(target_os = "macos")]
    {
        std::path::Path::new("/usr/sbin/screencapture").exists()
    }
    #[cfg(not(target_os = "macos"))]
    {
        false
    }
}

fn screen_memory_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app data directory unavailable: {e}"))?
        .join(SCREEN_MEMORY_DIR);
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("screen memory directory unavailable: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700))
            .map_err(|e| format!("screen memory directory protection failed: {e}"))?;
    }
    Ok(dir)
}

fn screen_memory_events_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(screen_memory_dir(app)?.join(SCREEN_MEMORY_EVENTS_JSONL))
}

fn agent_handoffs_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = screen_memory_dir(app)?.join("agent-handoffs");
    std::fs::create_dir_all(&dir)
        .map_err(|err| format!("agent handoff directory unavailable: {err}"))?;
    Ok(dir)
}

fn agent_handoff_path(app: &AppHandle, request_id: &str) -> Result<PathBuf, String> {
    let safe = sanitize_segment_id(request_id);
    if safe != request_id || !safe.starts_with("handoff-") {
        return Err("Invalid Rewind handoff request ID.".to_string());
    }
    Ok(agent_handoffs_dir(app)?.join(format!("{safe}.json")))
}

fn read_agent_handoff(path: &Path) -> Result<serde_json::Value, String> {
    serde_json::from_slice(
        &std::fs::read(path).map_err(|err| format!("Could not read {}: {err}", path.display()))?,
    )
    .map_err(|err| format!("Could not parse {}: {err}", path.display()))
}

fn write_agent_handoff(path: &Path, value: &serde_json::Value) -> Result<(), String> {
    let bytes = serde_json::to_vec_pretty(value)
        .map_err(|err| format!("Could not encode agent handoff: {err}"))?;
    write_atomic(path, &bytes)
}

#[tauri::command]
pub async fn screen_memory_next_agent_handoff(
    app: AppHandle,
) -> Result<Option<serde_json::Value>, String> {
    let mut pending = Vec::new();
    for entry in std::fs::read_dir(agent_handoffs_dir(&app)?)
        .map_err(|err| format!("Could not list agent handoffs: {err}"))?
    {
        let path = entry.map_err(|err| err.to_string())?.path();
        if path.extension().and_then(|value| value.to_str()) != Some("json") {
            continue;
        }
        let value = match read_agent_handoff(&path) {
            Ok(value) => value,
            Err(_) => continue,
        };
        if value.get("status").and_then(|value| value.as_str()) == Some("pending") {
            let requested_at = value
                .get("requestedAt")
                .and_then(|value| value.as_str())
                .unwrap_or_default()
                .to_string();
            pending.push((requested_at, value));
        }
    }
    pending.sort_by(|left, right| left.0.cmp(&right.0));
    Ok(pending.into_iter().next().map(|(_, value)| value))
}

#[tauri::command]
pub async fn screen_memory_update_agent_handoff(
    app: AppHandle,
    request_id: String,
    status: String,
    result: Option<serde_json::Value>,
    error: Option<String>,
) -> Result<(), String> {
    if !matches!(
        status.as_str(),
        "processing" | "ready" | "declined" | "failed"
    ) {
        return Err("Invalid Rewind handoff status.".to_string());
    }
    let path = agent_handoff_path(&app, &request_id)?;
    let mut value = read_agent_handoff(&path)?;
    let object = value
        .as_object_mut()
        .ok_or_else(|| "Rewind handoff is not an object.".to_string())?;
    object.insert("status".to_string(), serde_json::json!(status));
    object.insert("updatedAt".to_string(), serde_json::json!(now_iso()));
    scrub_terminal_handoff_fields(object, &status);
    if let Some(result) = result.and_then(|value| value.as_object().cloned()) {
        for (key, value) in result {
            if matches!(
                key.as_str(),
                "recordingId" | "agentUrl" | "contextUrl" | "expiresAt" | "autoDeleteAt"
            ) {
                object.insert(key, value);
            }
        }
    }
    if let Some(error) = error {
        object.insert(
            "error".to_string(),
            serde_json::json!(error.chars().take(1_000).collect::<String>()),
        );
    }
    write_agent_handoff(&path, &value)
}

fn scrub_terminal_handoff_fields(
    object: &mut serde_json::Map<String, serde_json::Value>,
    status: &str,
) {
    if matches!(status, "ready" | "declined" | "failed") {
        object.remove("reason");
    }
}

#[tauri::command]
pub async fn screen_memory_due_agent_handoffs(
    app: AppHandle,
) -> Result<Vec<serde_json::Value>, String> {
    let now = Utc::now();
    let mut due = Vec::new();
    for entry in std::fs::read_dir(agent_handoffs_dir(&app)?)
        .map_err(|err| format!("Could not list agent handoffs: {err}"))?
    {
        let path = entry.map_err(|err| err.to_string())?.path();
        if path.extension().and_then(|value| value.to_str()) != Some("json") {
            continue;
        }
        let value = match read_agent_handoff(&path) {
            Ok(value) => value,
            Err(_) => continue,
        };
        if value.get("status").and_then(|value| value.as_str()) != Some("ready")
            || value.get("autoDeletedAt").is_some()
        {
            continue;
        }
        let Some(auto_delete_at) = value
            .get("autoDeleteAt")
            .and_then(|value| value.as_str())
            .and_then(|value| DateTime::parse_from_rfc3339(value).ok())
        else {
            continue;
        };
        if auto_delete_at.with_timezone(&Utc) <= now {
            due.push(serde_json::json!({
                "requestId": value.get("requestId"),
                "recordingId": value.get("recordingId")
            }));
        }
    }
    Ok(due)
}

#[tauri::command]
pub async fn screen_memory_mark_agent_handoff_deleted(
    app: AppHandle,
    request_id: String,
) -> Result<(), String> {
    let path = agent_handoff_path(&app, &request_id)?;
    let mut value = read_agent_handoff(&path)?;
    let object = value
        .as_object_mut()
        .ok_or_else(|| "Rewind handoff is not an object.".to_string())?;
    object.insert("status".to_string(), serde_json::json!("deleted"));
    object.insert("autoDeletedAt".to_string(), serde_json::json!(now_iso()));
    write_agent_handoff(&path, &value)
}

#[tauri::command]
pub async fn screen_memory_cancel_agent_handoff_cleanup(
    app: AppHandle,
    request_id: String,
) -> Result<(), String> {
    let path = agent_handoff_path(&app, &request_id)?;
    let mut value = read_agent_handoff(&path)?;
    let object = value
        .as_object_mut()
        .ok_or_else(|| "Rewind handoff is not an object.".to_string())?;
    object.remove("autoDeleteAt");
    object.insert(
        "cleanupCanceledAt".to_string(),
        serde_json::json!(now_iso()),
    );
    object.insert(
        "cleanupCanceledReason".to_string(),
        serde_json::json!("promoted"),
    );
    write_agent_handoff(&path, &value)
}

fn segment_metadata_path(app: &AppHandle, segment_id: &str) -> Result<PathBuf, String> {
    Ok(screen_memory_dir(app)?.join(format!("{}.json", sanitize_segment_id(segment_id))))
}

fn segment_ocr_rows_path(app: &AppHandle, segment_id: &str) -> Result<PathBuf, String> {
    Ok(screen_memory_dir(app)?.join(format!("{}.ocr.jsonl", sanitize_segment_id(segment_id))))
}

fn segment_ocr_status_path(app: &AppHandle, segment_id: &str) -> Result<PathBuf, String> {
    Ok(screen_memory_dir(app)?.join(format!(
        "{}.ocr-status.json",
        sanitize_segment_id(segment_id)
    )))
}

fn segment_transcript_rows_path(app: &AppHandle, segment_id: &str) -> Result<PathBuf, String> {
    Ok(transcript_sidecar_paths(&screen_memory_dir(app)?, segment_id).0)
}

fn segment_transcript_status_path(app: &AppHandle, segment_id: &str) -> Result<PathBuf, String> {
    Ok(transcript_sidecar_paths(&screen_memory_dir(app)?, segment_id).1)
}

fn transcript_sidecar_paths(dir: &Path, segment_id: &str) -> (PathBuf, PathBuf) {
    let id = sanitize_segment_id(segment_id);
    (
        dir.join(format!("{id}.transcript.jsonl")),
        dir.join(format!("{id}.transcript-status.json")),
    )
}

fn remove_transcript_sidecars(dir: &Path, segment_id: &str) -> Result<(), String> {
    let (rows, status) = transcript_sidecar_paths(dir, segment_id);
    remove_file_if_exists(&rows)?;
    remove_file_if_exists(&status)
}

fn segment_media_path(
    app: &AppHandle,
    segment_id: &str,
    extension: &str,
) -> Result<PathBuf, String> {
    Ok(screen_memory_dir(app)?.join(format!(
        "{}.{}",
        sanitize_segment_id(segment_id),
        extension.trim_start_matches('.')
    )))
}

fn sanitize_segment_id(value: &str) -> String {
    let safe: String = value
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if safe.is_empty() {
        "segment".to_string()
    } else {
        safe
    }
}

fn next_segment_id() -> String {
    let counter = SEGMENT_COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("segment-{}-{counter}", Utc::now().timestamp_millis())
}

fn build_status(app: &AppHandle) -> Result<ScreenMemoryStatus, String> {
    let config = normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
    let storage_dir = screen_memory_dir(app)?;
    let (active_segment, last_error, exclusion_active) = {
        let state = app.state::<ScreenMemoryState>();
        let guard = state.inner.lock().map_err(|e| e.to_string())?;
        (
            guard
                .active
                .as_ref()
                .map(|active| ScreenMemoryActiveSegment {
                    id: active.id.clone(),
                    path: active.path.clone(),
                    mime_type: active.mime_type.to_string(),
                    started_at: active.started_at_iso.clone(),
                    duration_ms: active.started_at.elapsed().as_millis(),
                    width: active.width,
                    height: active.height,
                    capture_mode: active.capture_mode,
                }),
            guard.last_error.clone(),
            guard.exclusion_active,
        )
    };
    let state = if !config.enabled {
        ScreenMemoryRuntimeState::Disabled
    } else if active_segment.is_some() {
        ScreenMemoryRuntimeState::Recording
    } else if config.paused {
        ScreenMemoryRuntimeState::Paused
    } else {
        ScreenMemoryRuntimeState::Idle
    };

    let producer_active = active_segment.is_some();
    let coverage = coverage_language(&config, exclusion_active, producer_active);
    Ok(ScreenMemoryStatus {
        available: screen_memory_available(),
        state,
        config,
        storage_dir,
        active_segment,
        recent_segments: recent_segments(app, Some(5))?,
        last_error,
        exclusion_active,
        coverage,
    })
}

fn coverage_language(
    config: &ScreenMemoryConfig,
    exclusion_active: bool,
    producer_active: bool,
) -> String {
    if exclusion_active {
        return "Capture stopped for an excluded app. The entire in-flight media segment was discarded, and this interval is recorded as a source coverage gap.".to_string();
    }
    if !config.enabled {
        return "Rewind capture is disabled. Existing local segments remain available.".to_string();
    }
    if config.paused {
        return "Rewind capture is paused. Existing local segments remain available, and no new source coverage is being retained.".to_string();
    }
    if producer_active {
        return "Rewind is retaining local media coverage. Excluded applications stop capture and create explicit source coverage gaps.".to_string();
    }
    "Rewind is not currently retaining source coverage.".to_string()
}

pub(crate) fn rewind_clip_compatible(app: &AppHandle) -> Result<bool, String> {
    let status = build_status(app)?;
    Ok(status.available
        && matches!(status.state, ScreenMemoryRuntimeState::Recording)
        && status.last_error.is_none())
}

pub(crate) fn rewind_clip_sources(app: &AppHandle) -> Vec<CaptureSource> {
    let capture_mode = app
        .try_state::<ScreenMemoryState>()
        .and_then(|state| {
            state
                .inner
                .lock()
                .ok()
                .and_then(|runtime| runtime.active.as_ref().map(|active| active.capture_mode))
        })
        .unwrap_or_else(|| {
            let base_mode = crate::config::feature_config(app)
                .screen_memory
                .capture_mode;
            effective_capture_mode(app, base_mode)
        });
    requested_sources(capture_mode)
}

fn effective_mode(
    base_mode: RewindCaptureMode,
    temporary_audio_consumers: usize,
) -> RewindCaptureMode {
    if temporary_audio_consumers > 0 {
        RewindCaptureMode::VisualsAudio
    } else {
        base_mode
    }
}

fn effective_capture_mode(app: &AppHandle, base_mode: RewindCaptureMode) -> RewindCaptureMode {
    let temporary_audio_consumers = app
        .try_state::<ScreenMemoryState>()
        .and_then(|state| {
            state
                .inner
                .lock()
                .ok()
                .map(|runtime| runtime.temporary_audio_consumers.len())
        })
        .unwrap_or(0);
    effective_mode(base_mode, temporary_audio_consumers)
}

fn temporary_audio_lease_available(
    enabled: bool,
    paused: bool,
    producer_active: bool,
    include_mic: bool,
    include_system_audio: bool,
) -> bool {
    enabled && !paused && producer_active && (include_mic || include_system_audio)
}

pub(crate) fn acquire_temporary_audio_consumer(
    app: &AppHandle,
    owner_id: &str,
    consumer: CaptureConsumer,
    include_mic: bool,
    include_system_audio: bool,
) -> Result<Option<TemporaryAudioLease>, String> {
    if owner_id.trim().is_empty() {
        return Err("temporary audio consumer owner id cannot be empty".into());
    }
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    let config = normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
    let (mut producer_active, already_present, exclusion_active) = {
        let runtime = state.inner.lock().map_err(|error| error.to_string())?;
        (
            runtime.active.is_some(),
            runtime.temporary_audio_consumers.contains_key(owner_id),
            runtime.exclusion_active,
        )
    };
    if !config.enabled || config.paused {
        if producer_active {
            stop_active_segment_inner(app)?;
        }
        return Ok(None);
    }
    if exclusion_active {
        return Ok(None);
    }
    if !producer_active {
        ensure_running_inner(app, &config)?;
        producer_active = state
            .inner
            .lock()
            .map_err(|error| error.to_string())?
            .active
            .is_some();
    }
    if already_present {
        return Ok(Some(TemporaryAudioLease {
            owner_id: owner_id.to_owned(),
        }));
    }
    if !temporary_audio_lease_available(
        config.enabled,
        config.paused,
        producer_active,
        include_mic,
        include_system_audio,
    ) {
        return Ok(None);
    }

    let mut sources = Vec::new();
    if include_mic {
        sources.push(CaptureSource::Microphone);
    }
    if include_system_audio {
        sources.push(CaptureSource::SystemAudio);
    }
    let graph_lease = app
        .state::<CaptureGraphState>()
        .0
        .lock()
        .map_err(|error| error.to_string())?
        .start_consumer(consumer, sources)
        .map_err(capture_graph_error)?;
    {
        let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
        runtime.temporary_audio_consumers.insert(
            owner_id.to_owned(),
            TemporaryAudioConsumer {
                graph_lease_id: graph_lease.id.clone(),
            },
        );
    }

    let needs_upgrade = state
        .inner
        .lock()
        .map_err(|error| error.to_string())?
        .active
        .as_ref()
        .is_some_and(|active| active.capture_mode != RewindCaptureMode::VisualsAudio);
    if needs_upgrade {
        if let Err(error) = rotate_segment_inner(app, &config) {
            rollback_temporary_audio_consumer(app, owner_id);
            return Err(format!("rewind-audio-upgrade-failed: {error}"));
        }
    }
    Ok(Some(TemporaryAudioLease {
        owner_id: owner_id.to_owned(),
    }))
}

pub(crate) fn release_temporary_audio_consumer(
    app: &AppHandle,
    lease: TemporaryAudioLease,
) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    let Some(consumer) = state
        .inner
        .lock()
        .map_err(|error| error.to_string())?
        .temporary_audio_consumers
        .remove(&lease.owner_id)
    else {
        return Ok(());
    };
    end_graph_lease(app, &consumer.graph_lease_id);

    if capture_mode_restore_needed(app) {
        schedule_capture_mode_restore(app.clone());
    }
    Ok(())
}

const CAPTURE_MODE_RESTORE_GRACE: Duration = Duration::from_secs(5);

fn schedule_capture_mode_restore(app: AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(CAPTURE_MODE_RESTORE_GRACE);
        let state = app.state::<ScreenMemoryState>();
        let _transition = match state.transition.lock() {
            Ok(guard) => guard,
            Err(error) => {
                record_error(&app, error.to_string());
                return;
            }
        };
        if !capture_mode_restore_needed(&app) {
            return;
        }
        let config =
            normalize_screen_memory_config(crate::config::feature_config(&app).screen_memory);
        if let Err(error) = rotate_segment_inner(&app, &config) {
            record_error(&app, error);
        }
    });
}

fn capture_mode_restore_needed(app: &AppHandle) -> bool {
    let config = normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
    let state = app.state::<ScreenMemoryState>();
    let Ok(runtime) = state.inner.lock() else {
        return false;
    };
    capture_mode_restore_decision(
        config.enabled,
        config.paused,
        runtime.active.as_ref().map(|active| active.capture_mode),
        config.capture_mode,
        runtime.temporary_audio_consumers.len(),
    )
}

fn capture_mode_restore_decision(
    enabled: bool,
    paused: bool,
    active_mode: Option<RewindCaptureMode>,
    base_mode: RewindCaptureMode,
    temporary_audio_consumers: usize,
) -> bool {
    if !enabled || paused {
        return false;
    }
    let desired = effective_mode(base_mode, temporary_audio_consumers);
    active_mode.is_some_and(|mode| mode != desired)
}

fn rollback_temporary_audio_consumer(app: &AppHandle, owner_id: &str) {
    let consumer = app
        .state::<ScreenMemoryState>()
        .inner
        .lock()
        .ok()
        .and_then(|mut runtime| runtime.temporary_audio_consumers.remove(owner_id));
    if let Some(consumer) = consumer {
        end_graph_lease(app, &consumer.graph_lease_id);
    }
}

fn end_graph_lease(app: &AppHandle, lease_id: &str) {
    if let Ok(mut graph) = app.state::<CaptureGraphState>().0.lock() {
        if let Err(error) = graph.end_consumer(lease_id) {
            eprintln!("[clips-tray] temporary audio graph lease close failed: {error}");
        }
    }
}

pub(crate) fn fence_active_for_clip(
    app: &AppHandle,
) -> Result<ScreenMemorySegmentMetadata, String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    let active = {
        let active = state
            .inner
            .lock()
            .map_err(|error| error.to_string())?
            .active
            .take();
        active
    }
    .ok_or_else(|| "rewind-not-compatible: Screen Memory is not recording".to_string())?;
    if exclusion_is_tainted(&active.exclusion_state) {
        let gap = active_exclusion_gap(active.started_at, active.capture_mode);
        let segment_id = active.id.clone();
        {
            let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
            runtime.exclusion_active = true;
            runtime.exclusion_gap = Some(gap);
        }
        discard_active_segment(active);
        discard_segment_artifacts(app, &segment_id)?;
        end_rewind_lease(app);
        let _ = app.emit(SCREEN_MEMORY_EVENT, ());
        return Err(
            "rewind-not-compatible: recognized privacy exclusion created a coverage gap".into(),
        );
    }
    match fence_rotate_segment(app, active) {
        Ok((segment, next)) => {
            write_segment_metadata(app, &segment)?;
            install_rotated_segment(app, next)?;
            Ok(segment)
        }
        Err(active) => {
            if let Ok(mut runtime) = app.state::<ScreenMemoryState>().inner.lock() {
                runtime.active = Some(active);
            }
            Err("rewind-not-compatible: active Screen Memory backend cannot fence".into())
        }
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn prepare_shared_clip_sink(
    app: &AppHandle,
    path: PathBuf,
    include_mic: bool,
    include_system_audio: bool,
    has_camera: bool,
    upload: native_screen::ClipLiveUploadConfig,
) -> Result<native_screen::SharedClipSink, String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    let runtime = state.inner.lock().map_err(|error| error.to_string())?;
    let active = runtime
        .active
        .as_ref()
        .ok_or_else(|| "rewind-not-compatible: Screen Memory is not recording".to_string())?;
    if exclusion_is_tainted(&active.exclusion_state) {
        return Err(not_compatible_clip_sink(
            "recognized privacy exclusion created a coverage gap",
        ));
    }
    let width = active
        .width
        .ok_or_else(|| not_compatible_clip_sink("Screen Memory width is unavailable"))?;
    let height = active
        .height
        .ok_or_else(|| not_compatible_clip_sink("Screen Memory height is unavailable"))?;
    native_screen::prepare_shared_clip_sink(
        app,
        &active.backend,
        native_screen::SharedClipSinkRequest {
            path,
            width,
            height,
            include_mic,
            include_system_audio,
            has_camera,
            upload,
        },
    )
}

#[cfg(target_os = "macos")]
fn not_compatible_clip_sink(detail: &str) -> String {
    format!("rewind-not-compatible: {detail}")
}

fn ensure_running(app: &AppHandle, config: &ScreenMemoryConfig) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    ensure_running_inner(app, config)
}

fn ensure_running_inner(app: &AppHandle, config: &ScreenMemoryConfig) -> Result<(), String> {
    if crate::rewind_capture_suspension::is_active(app) {
        return Ok(());
    }
    let mut config = config.clone();
    config.capture_mode = effective_capture_mode(app, config.capture_mode);
    if !screen_memory_available() {
        return Err("Screen Memory capture is currently macOS-only.".to_string());
    }

    {
        let state = app.state::<ScreenMemoryState>();
        let guard = state.inner.lock().map_err(|e| e.to_string())?;
        if guard.active.is_some()
            || guard.exclusion_active
            || guard
                .worker_stop
                .as_ref()
                .is_some_and(|stop| !stop.load(Ordering::Relaxed))
        {
            return Ok(());
        }
    }

    let active = start_new_segment(app, config.capture_mode)?;
    let stop = Arc::new(AtomicBool::new(false));
    {
        let state = app.state::<ScreenMemoryState>();
        let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
        if guard.active.is_some() {
            drop(guard);
            discard_active_segment(active);
            return Ok(());
        }
        guard.active = Some(active);
        guard.worker_stop = Some(Arc::clone(&stop));
        guard.last_error = None;
    }

    if let Err(err) = start_rewind_lease(app, config.capture_mode) {
        let _ = stop_active_segment_inner(app);
        return Err(err);
    }

    spawn_rotator(app.clone(), stop);
    prune_segments(app, &config)?;
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    Ok(())
}

fn spawn_rotator(app: AppHandle, stop: Arc<AtomicBool>) {
    std::thread::spawn(move || {
        let mut recovery_retry_delay = Duration::ZERO;
        let mut mode_change_retry_delay = Duration::ZERO;
        loop {
            let capture_missing = match screen_memory_capture_missing(&app) {
                Ok(capture_missing) => capture_missing,
                Err(error) => {
                    record_error(&app, error);
                    return;
                }
            };
            if !capture_missing {
                recovery_retry_delay = Duration::ZERO;
            } else if !recovery_retry_delay.is_zero()
                && !wait_for_capture_recovery_retry(&stop, recovery_retry_delay)
            {
                return;
            }

            let config =
                normalize_screen_memory_config(crate::config::feature_config(&app).screen_memory);
            let rotation_wait =
                match wait_for_rotation(&app, &stop, &config, mode_change_retry_delay) {
                    Ok(rotation_wait) => rotation_wait,
                    Err(error) => {
                        record_error(&app, error);
                        return;
                    }
                };
            match rotation_wait {
                RotationWait::Stop => return,
                RotationWait::Resumed => {
                    recovery_retry_delay = Duration::ZERO;
                    mode_change_retry_delay = Duration::ZERO;
                    continue;
                }
                RotationWait::Rotate => {}
            }
            let config =
                normalize_screen_memory_config(crate::config::feature_config(&app).screen_memory);
            if !config.enabled || config.paused {
                return;
            }
            if let Err(err) = rotate_segment_from_worker(&app, &stop, &config) {
                record_error(&app, err);
            }
            match screen_memory_capture_missing(&app) {
                Ok(true) => {
                    recovery_retry_delay = next_capture_recovery_retry_delay(recovery_retry_delay);
                }
                Ok(false) => recovery_retry_delay = Duration::ZERO,
                Err(error) => {
                    record_error(&app, error);
                    return;
                }
            }
            match screen_memory_mode_change_pending(&app) {
                Ok(true) => {
                    mode_change_retry_delay =
                        next_capture_recovery_retry_delay(mode_change_retry_delay);
                }
                Ok(false) => mode_change_retry_delay = Duration::ZERO,
                Err(error) => {
                    record_error(&app, error);
                    return;
                }
            }
        }
    });
}

fn screen_memory_capture_missing(app: &AppHandle) -> Result<bool, String> {
    let state = app.state::<ScreenMemoryState>();
    let runtime = state.inner.lock().map_err(|error| error.to_string())?;
    Ok(runtime.active.is_none() && !runtime.exclusion_active)
}

fn screen_memory_exclusion_active(app: &AppHandle) -> Result<bool, String> {
    let state = app.state::<ScreenMemoryState>();
    let runtime = state.inner.lock().map_err(|error| error.to_string())?;
    Ok(runtime.exclusion_active)
}

fn screen_memory_mode_change_pending(app: &AppHandle) -> Result<bool, String> {
    let config = normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
    if !config.enabled || config.paused || crate::rewind_capture_suspension::is_active(app) {
        return Ok(false);
    }
    let capture_mode = effective_capture_mode(app, config.capture_mode);
    let state = app.state::<ScreenMemoryState>();
    let runtime = state.inner.lock().map_err(|error| error.to_string())?;
    Ok(!runtime.exclusion_active
        && runtime
            .active
            .as_ref()
            .is_some_and(|active| active.capture_mode != capture_mode))
}

fn wait_for_capture_recovery_retry(stop: &AtomicBool, delay: Duration) -> bool {
    let deadline = Instant::now() + delay;
    while !stop.load(Ordering::Relaxed) {
        let remaining = deadline.saturating_duration_since(Instant::now());
        if remaining.is_zero() {
            return true;
        }
        std::thread::sleep(remaining.min(ROTATOR_TICK));
    }
    false
}

fn next_capture_recovery_retry_delay(previous: Duration) -> Duration {
    if previous.is_zero() {
        CAPTURE_RECOVERY_RETRY_INITIAL_DELAY
    } else {
        previous
            .saturating_mul(2)
            .min(CAPTURE_RECOVERY_RETRY_MAX_DELAY)
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum RotationWait {
    Stop,
    Rotate,
    Resumed,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum ExclusionTransition {
    KeepCapturing,
    Suspend,
    StaySuspended,
    Resume,
}

fn exclusion_transition(exclusion_active: bool, recognized: bool) -> ExclusionTransition {
    match (exclusion_active, recognized) {
        (false, false) => ExclusionTransition::KeepCapturing,
        (false, true) => ExclusionTransition::Suspend,
        (true, true) => ExclusionTransition::StaySuspended,
        (true, false) => ExclusionTransition::Resume,
    }
}

fn exclusion_resume_allowed(
    enabled: bool,
    paused: bool,
    stop_requested: bool,
    recognized: bool,
    exclusion_active: bool,
    producer_active: bool,
) -> bool {
    enabled && !paused && !stop_requested && !recognized && exclusion_active && !producer_active
}

fn wait_for_rotation(
    app: &AppHandle,
    stop: &AtomicBool,
    config: &ScreenMemoryConfig,
    mode_change_retry_delay: Duration,
) -> Result<RotationWait, String> {
    if stop.load(Ordering::Relaxed) {
        return Ok(RotationWait::Stop);
    }
    if crate::rewind_capture_suspension::is_active(app) {
        return Ok(wait_for_capture_suspension_to_clear(app, stop));
    }
    if screen_memory_exclusion_active(app)? {
        return Ok(wait_for_exclusion(app, stop));
    }
    if screen_memory_capture_missing(app)? {
        let live_config =
            normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
        let (_, exclusion_reason) = sample_active_window(&live_config);
        if let Some(reason) = exclusion_reason {
            return Ok(suspend_for_detected_exclusion(app, stop, reason));
        }
        return Ok(RotationWait::Rotate);
    }
    let deadline = Instant::now() + Duration::from_secs(config.segment_seconds);
    let mode_retry_delay = if mode_change_retry_delay.is_zero() {
        CAPTURE_RECOVERY_RETRY_INITIAL_DELAY
    } else {
        mode_change_retry_delay
    };
    let mut mode_change_retry_at =
        screen_memory_mode_change_pending(app)?.then(|| Instant::now() + mode_retry_delay);
    let mut next_sample = Instant::now();
    let mut next_exclusion_poll = Instant::now();
    loop {
        if stop.load(Ordering::Relaxed) {
            return Ok(RotationWait::Stop);
        }
        if crate::rewind_capture_suspension::is_active(app) {
            return Ok(wait_for_capture_suspension_to_clear(app, stop));
        }
        if screen_memory_exclusion_active(app)? {
            return Ok(wait_for_exclusion(app, stop));
        }
        let now = Instant::now();
        if now >= deadline || mode_change_retry_at.is_some_and(|retry_at| now >= retry_at) {
            return Ok(RotationWait::Rotate);
        }
        if now >= next_exclusion_poll {
            let live_config =
                normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
            let (event, exclusion_reason) = sample_active_window(&live_config);
            match exclusion_transition(
                screen_memory_exclusion_active(app)?,
                exclusion_reason.is_some(),
            ) {
                ExclusionTransition::Suspend => {
                    return Ok(suspend_for_detected_exclusion(
                        app,
                        stop,
                        exclusion_reason.unwrap_or("privacy-exclusion"),
                    ));
                }
                ExclusionTransition::StaySuspended | ExclusionTransition::Resume => {
                    return Ok(wait_for_exclusion(app, stop));
                }
                ExclusionTransition::KeepCapturing => {}
            }
            mode_change_retry_at = screen_memory_mode_change_pending(app)?
                .then(|| mode_change_retry_at.unwrap_or(now + mode_retry_delay));
            if now >= next_sample {
                append_worker_event(app, stop, event);
                next_sample = now + Duration::from_secs(live_config.sample_interval_seconds.max(1));
            }
            next_exclusion_poll = now + EXCLUSION_POLL_INTERVAL;
        }
        let remaining = deadline.saturating_duration_since(Instant::now());
        let until_sample = next_sample.saturating_duration_since(Instant::now());
        let until_exclusion = next_exclusion_poll.saturating_duration_since(Instant::now());
        let until_mode_change_retry = mode_change_retry_at
            .map(|retry_at| retry_at.saturating_duration_since(Instant::now()))
            .unwrap_or(remaining);
        std::thread::sleep(
            remaining
                .min(until_sample)
                .min(until_exclusion)
                .min(until_mode_change_retry)
                .min(ROTATOR_TICK),
        );
    }
}

fn wait_for_capture_suspension_to_clear(app: &AppHandle, stop: &AtomicBool) -> RotationWait {
    while !stop.load(Ordering::Relaxed) && crate::rewind_capture_suspension::is_active(app) {
        std::thread::sleep(ROTATOR_TICK);
    }
    if stop.load(Ordering::Relaxed) {
        RotationWait::Stop
    } else {
        RotationWait::Resumed
    }
}

fn suspend_for_detected_exclusion(
    app: &AppHandle,
    stop: &AtomicBool,
    reason: &'static str,
) -> RotationWait {
    mark_active_segment_exclusion_tainted(app);
    append_worker_event(app, stop, coverage_gap_event(reason));
    if let Err(error) = suspend_for_exclusion(app) {
        record_error(app, error);
    }
    wait_for_exclusion(app, stop)
}

fn wait_for_exclusion(app: &AppHandle, stop: &AtomicBool) -> RotationWait {
    if wait_for_exclusion_to_clear(app, stop) {
        RotationWait::Stop
    } else {
        RotationWait::Resumed
    }
}

fn mark_active_segment_exclusion_tainted(app: &AppHandle) {
    if let Some(state) = app.try_state::<ScreenMemoryState>() {
        let generation = mark_exclusion_observed(&state);
        if let Ok(runtime) = state.inner.lock() {
            if let Some(active) = runtime.active.as_ref() {
                mark_exclusion_tainted(&active.exclusion_state);
            }
            mark_exclusion_applied(&state, generation);
        }
    }
}

fn sample_active_window(config: &ScreenMemoryConfig) -> (ScreenMemoryEvent, Option<&'static str>) {
    #[cfg(target_os = "macos")]
    {
        let (context, owner_pid) =
            crate::accessibility::macos::active_window_context_with_pid_impl();
        if let Some(reason) = event_exclusion_reason(
            config,
            context.bundle_id.as_deref(),
            context.window_title.as_deref(),
        ) {
            return (coverage_gap_event(reason), Some(reason));
        }
        (
            ScreenMemoryEvent {
                captured_at: now_iso(),
                app_name: context.app_name,
                window_title: context.window_title,
                bundle_id: context.bundle_id,
                source: context.source,
                coverage_gap_reason: None,
                accessibility: owner_pid
                    .and_then(crate::accessibility::macos::semantic_fingerprint_for_pid_impl),
            },
            None,
        )
    }
    #[cfg(not(target_os = "macos"))]
    {
        (
            ScreenMemoryEvent {
                captured_at: now_iso(),
                app_name: None,
                window_title: None,
                bundle_id: None,
                source: "unsupported".to_string(),
                coverage_gap_reason: None,
                accessibility: None,
            },
            None,
        )
    }
}

fn event_exclusion_reason(
    config: &ScreenMemoryConfig,
    bundle_id: Option<&str>,
    window_title: Option<&str>,
) -> Option<&'static str> {
    let normalized_bundle_id = bundle_id.map(|value| value.trim().to_ascii_lowercase());
    if normalized_bundle_id.as_deref().is_some_and(|bundle_id| {
        config
            .excluded_bundle_ids
            .iter()
            .any(|excluded| excluded.eq_ignore_ascii_case(bundle_id))
    }) {
        return Some("excluded-bundle-id");
    }

    if config.exclude_private_windows
        && window_title.is_some_and(|title| {
            let title = title.to_ascii_lowercase();
            [
                "incognito",
                "inprivate",
                "private browsing",
                "private window",
            ]
            .iter()
            .any(|marker| title.contains(marker))
        })
    {
        return Some("excluded-private-window");
    }

    None
}

fn coverage_gap_event(reason: &str) -> ScreenMemoryEvent {
    ScreenMemoryEvent {
        captured_at: now_iso(),
        app_name: None,
        window_title: None,
        bundle_id: None,
        source: "coverage-gap".to_string(),
        coverage_gap_reason: Some(reason.to_string()),
        accessibility: None,
    }
}

fn suspend_for_exclusion(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    let active = {
        let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
        if runtime.exclusion_active {
            return Ok(());
        }
        let worker_running = runtime
            .worker_stop
            .as_ref()
            .is_some_and(|stop| !stop.load(Ordering::Relaxed));
        let config = crate::config::feature_config(app).screen_memory;
        if !worker_running || !config.enabled || config.paused {
            return Ok(());
        }
        let active = runtime.active.take();
        runtime.exclusion_active = true;
        runtime.exclusion_gap = Some(match active.as_ref() {
            Some(active) => active_exclusion_gap(active.started_at, active.capture_mode),
            None => active_exclusion_gap(
                Instant::now(),
                effective_mode(config.capture_mode, runtime.temporary_audio_consumers.len()),
            ),
        });
        active
    };

    if let Some(active) = active {
        let segment_id = active.id.clone();
        discard_active_segment(active);
        discard_segment_artifacts(app, &segment_id)?;
    }
    end_rewind_lease(app);
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    Ok(())
}

fn wait_for_exclusion_to_clear(app: &AppHandle, stop: &AtomicBool) -> bool {
    loop {
        if stop.load(Ordering::Relaxed) {
            return true;
        }
        let config =
            normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
        if !config.enabled || config.paused {
            return true;
        }
        let recognized = sample_active_window(&config).1.is_some();
        if exclusion_transition(true, recognized) == ExclusionTransition::Resume {
            match resume_after_exclusion(app, &config, stop) {
                Ok(true) => return false,
                Ok(false) => {}
                Err(error) => record_error(app, error),
            }
        }
        std::thread::sleep(EXCLUSION_POLL_INTERVAL);
    }
}

/// Returns true only after one replacement producer is installed. A second
/// recognition check is made while holding the producer transition lock so a
/// config callback, temporary-audio request, or stop cannot race a second start.
fn resume_after_exclusion(
    app: &AppHandle,
    _config: &ScreenMemoryConfig,
    stop: &AtomicBool,
) -> Result<bool, String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    if crate::rewind_capture_suspension::is_active(app) {
        return Ok(false);
    }
    let current = normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
    let recognized = sample_active_window(&current).1.is_some();
    let (exclusion_active, producer_active) = {
        let runtime = state.inner.lock().map_err(|error| error.to_string())?;
        (runtime.exclusion_active, runtime.active.is_some())
    };
    if !exclusion_resume_allowed(
        current.enabled,
        current.paused,
        stop.load(Ordering::Relaxed),
        recognized,
        exclusion_active,
        producer_active,
    ) {
        return Ok(producer_active);
    }

    let mode = effective_capture_mode(app, current.capture_mode);
    let next = start_new_segment(app, mode)?;
    if let Err(error) = install_rotated_segment(app, next) {
        let failed = state
            .inner
            .lock()
            .ok()
            .and_then(|mut runtime| runtime.active.take());
        if let Some(failed) = failed {
            discard_active_segment(failed);
        }
        end_rewind_lease(app);
        return Err(error);
    }

    let gap = {
        let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
        runtime.exclusion_active = false;
        runtime.exclusion_gap.take()
    };
    if let Some(gap) = gap {
        record_source_coverage_gap(app, gap, Instant::now());
    }
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    Ok(true)
}

fn record_source_coverage_gap(app: &AppHandle, gap: ActiveExclusionGap, ended_at: Instant) {
    let graph_state = app.state::<CaptureGraphState>();
    let Ok(mut graph) = graph_state.0.lock() else {
        return;
    };
    for source in gap.sources {
        if let Err(error) = graph.record_coverage_gap_at(
            source,
            CoverageGapReason::PrivacyExclusion,
            gap.started_at,
            ended_at,
        ) {
            eprintln!("[clips-tray] exclusion coverage gap record failed: {error}");
        }
    }
}

fn discard_excluded_segment(
    app: &AppHandle,
    active: ActiveScreenMemorySegment,
) -> Result<(), String> {
    let segment_id = active.id.clone();
    let started_at = active.started_at;
    let capture_mode = active.capture_mode;
    discard_active_segment(active);

    let state_result = app
        .state::<ScreenMemoryState>()
        .inner
        .lock()
        .map_err(|error| error.to_string())
        .map(|mut runtime| begin_exclusion_gap(&mut runtime, started_at, capture_mode));
    let artifacts_result = discard_segment_artifacts(app, &segment_id);
    end_rewind_lease(app);
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    state_result.and(artifacts_result)
}

fn discard_finalized_excluded_segment(
    app: &AppHandle,
    segment: ScreenMemorySegmentMetadata,
    gap_started_at: Instant,
    capture_mode: RewindCaptureMode,
) -> Result<(), String> {
    let mut paths = vec![segment.path];
    paths.extend(segment.system_audio_path);
    paths.extend(segment.microphone_path);
    discard_excluded_mode_change_artifacts(app, &segment.id, &paths, gap_started_at, capture_mode)
}

fn discard_excluded_mode_change_artifacts(
    app: &AppHandle,
    segment_id: &str,
    paths: &[PathBuf],
    gap_started_at: Instant,
    capture_mode: RewindCaptureMode,
) -> Result<(), String> {
    let (active, state_result) = {
        let state = app.state::<ScreenMemoryState>();
        let state_result = state
            .inner
            .lock()
            .map(|mut runtime| {
                begin_exclusion_gap(&mut runtime, gap_started_at, capture_mode);
                let active = runtime.active.take();
                if let Some(active) = active.as_ref() {
                    begin_exclusion_gap(&mut runtime, active.started_at, active.capture_mode);
                }
                active
            })
            .map_err(|error| error.to_string());
        match state_result {
            Ok(active) => (active, Ok(())),
            Err(error) => (None, Err(error)),
        }
    };
    if let Some(active) = active {
        discard_active_segment(active);
    }
    let mut cleanup_errors = state_result.err().into_iter().collect::<Vec<_>>();
    for path in paths {
        if let Err(error) = remove_file_if_exists(path) {
            cleanup_errors.push(error);
        }
    }
    if let Err(error) = discard_segment_artifacts(app, segment_id) {
        cleanup_errors.push(error);
    }
    end_rewind_lease(app);
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    if cleanup_errors.is_empty() {
        Ok(())
    } else {
        Err(cleanup_errors.join("; "))
    }
}

fn discard_segment_artifacts(app: &AppHandle, segment_id: &str) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    {
        let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
        runtime.ocr_queue.retain(|job| job.segment.id != segment_id);
        runtime
            .ocr_cancelled_segments
            .insert(segment_id.to_string());
        runtime
            .transcript_queue
            .retain(|job| job.segment.id != segment_id);
        runtime
            .transcript_cancelled_segments
            .insert(segment_id.to_string());
    }
    let dir = screen_memory_dir(app)?;
    let (transcript_rows, transcript_status) = transcript_sidecar_paths(&dir, segment_id);
    remove_discarded_sidecars(&[
        segment_metadata_path(app, segment_id)?,
        segment_ocr_rows_path(app, segment_id)?,
        segment_ocr_status_path(app, segment_id)?,
        transcript_rows,
        transcript_status,
    ])
}

fn remove_discarded_sidecars(paths: &[PathBuf]) -> Result<(), String> {
    for path in paths {
        remove_file_if_exists(path)?;
    }
    Ok(())
}

fn append_event(app: &AppHandle, event: ScreenMemoryEvent) {
    if let Err(err) = append_event_inner(app, &event, None) {
        eprintln!("[clips-tray] Screen Memory event append failed: {err}");
    }
}

fn append_worker_event(app: &AppHandle, stop: &AtomicBool, event: ScreenMemoryEvent) {
    if let Err(err) = append_event_inner(app, &event, Some(stop)) {
        eprintln!("[clips-tray] Screen Memory event append failed: {err}");
    }
}

fn append_event_inner(
    app: &AppHandle,
    event: &ScreenMemoryEvent,
    stop: Option<&AtomicBool>,
) -> Result<bool, String> {
    let path = screen_memory_events_path(app)?;
    let state = app.state::<ScreenMemoryState>();
    append_event_path(&state.event_log, &path, event, stop)
}

fn append_event_path(
    event_log: &Mutex<()>,
    path: &Path,
    event: &ScreenMemoryEvent,
    stop: Option<&AtomicBool>,
) -> Result<bool, String> {
    let _event_log = event_log.lock().map_err(|error| error.to_string())?;
    // Clear History stops the producer before taking this same log lock. A
    // producer already waiting here must not recreate the cleared log.
    if stop.is_some_and(|stop| stop.load(Ordering::Relaxed)) {
        return Ok(false);
    }
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .map_err(|e| format!("screen memory events open failed: {e}"))?;
    serde_json::to_writer(&mut file, event)
        .map_err(|e| format!("screen memory event encode failed: {e}"))?;
    file.write_all(b"\n")
        .map_err(|e| format!("screen memory event write failed: {e}"))?;
    Ok(true)
}

fn rotate_segment(app: &AppHandle, config: &ScreenMemoryConfig) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    if crate::rewind_capture_suspension::is_active(app) {
        return Ok(());
    }
    rotate_segment_inner(app, config)
}

fn rotate_segment_from_worker(
    app: &AppHandle,
    stop: &Arc<AtomicBool>,
    config: &ScreenMemoryConfig,
) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    if stop.load(Ordering::Relaxed) || crate::rewind_capture_suspension::is_active(app) {
        return Ok(());
    }
    let current_worker = state
        .inner
        .lock()
        .map_err(|error| error.to_string())?
        .worker_stop
        .as_ref()
        .is_some_and(|current| Arc::ptr_eq(current, stop));
    if !current_worker {
        return Ok(());
    }
    rotate_segment_inner(app, config)
}

fn rotate_segment_inner(app: &AppHandle, config: &ScreenMemoryConfig) -> Result<(), String> {
    let mut config = config.clone();
    config.capture_mode = effective_capture_mode(app, config.capture_mode);
    let (active_mode, exclusion_active) = {
        let state = app.state::<ScreenMemoryState>();
        let runtime = state.inner.lock().map_err(|error| error.to_string())?;
        (
            runtime.active.as_ref().map(|active| active.capture_mode),
            runtime.exclusion_active,
        )
    };
    if active_mode.is_none() && exclusion_active {
        return Ok(());
    }
    if active_mode.is_some_and(|mode| mode != config.capture_mode) {
        return rotate_segment_with_capture_mode_change(app, &config);
    }

    let active = {
        let state = app.state::<ScreenMemoryState>();
        let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
        guard.active.take()
    };

    if let Some(active) = active {
        if exclusion_is_tainted(&active.exclusion_state) {
            let gap = active_exclusion_gap(active.started_at, active.capture_mode);
            let segment_id = active.id.clone();
            {
                let state = app.state::<ScreenMemoryState>();
                let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
                runtime.exclusion_active = true;
                runtime.exclusion_gap = Some(gap);
            }
            discard_active_segment(active);
            discard_segment_artifacts(app, &segment_id)?;
            end_rewind_lease(app);
            let _ = app.emit(SCREEN_MEMORY_EVENT, ());
            return Ok(());
        }
        // A fence keeps the physical producer, so a pending cadence profile
        // change takes the same stop/start path as a mode change.
        if active.capture_mode == config.capture_mode
            && !capture_profile_transition_due(app, &active)
        {
            retry_unapplied_cadence(&active);
            match fence_rotate_segment(app, active) {
                Ok((segment, next)) => {
                    if let Err(error) = write_segment_metadata(app, &segment) {
                        record_error(app, error);
                    } else {
                        enqueue_segment_ocr(app, segment.clone(), config.sample_interval_seconds);
                        if let Err(error) = prune_segments(app, &config) {
                            record_error(app, error);
                        }
                    }
                    return install_rotated_segment(app, next);
                }
                Err(active) => match finalize_active_segment(app, active) {
                    Ok(segment) => {
                        write_segment_metadata(app, &segment)?;
                        enqueue_segment_ocr(app, segment.clone(), config.sample_interval_seconds);
                        prune_segments(app, &config)?;
                    }
                    Err(err) => {
                        record_error(app, err);
                        end_rewind_lease(app);
                    }
                },
            }
        } else {
            let state = app.state::<ScreenMemoryState>();
            state
                .inner
                .lock()
                .map_err(|error| error.to_string())?
                .active = Some(active);
            return rotate_segment_with_capture_mode_change(app, &config);
        }
    }

    let next = match start_new_segment(app, config.capture_mode) {
        Ok(next) => next,
        Err(err) => {
            end_rewind_lease(app);
            return Err(err);
        }
    };
    install_rotated_segment(app, next)
}

/// A fenced rotation keeps the producer, so it is where a live cadence update
/// that failed gets another try: one attempt per rotation, made under Screen
/// Memory's transition lock so it stays ordered with a Clip acquiring demand.
fn retry_unapplied_cadence(active: &ActiveScreenMemorySegment) {
    if let Err(error) = active.backend.retry_unapplied_cadence() {
        crate::logfile::diagnostic(&format!(
            "[capture-profile] code=rewind-passive-cadence-retry-failed segment={} error={error}",
            active.id
        ));
    }
}

fn rotate_segment_with_capture_mode_change(
    app: &AppHandle,
    config: &ScreenMemoryConfig,
) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let expected_generation =
        capture_start_generation(state.capture_start_gate.load(Ordering::SeqCst));
    let (_, exclusion_reason) = sample_active_window(config);
    let current_window_excluded = exclusion_reason.is_some();
    if let Some(reason) = exclusion_reason {
        mark_active_segment_exclusion_tainted(app);
        append_event(app, coverage_gap_event(reason));
    }
    let (start_allowed, active) = {
        let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
        let gate = state.capture_start_gate.load(Ordering::SeqCst);
        let active_exclusion_tainted = runtime
            .active
            .as_ref()
            .is_some_and(|active| exclusion_is_tainted(&active.exclusion_state));
        let applied_generation = state.exclusion_applied_generation.load(Ordering::SeqCst);
        let start_allowed = capture_mode_change_start_allowed(
            current_window_excluded || runtime.exclusion_active,
            active_exclusion_tainted,
            expected_generation,
            capture_start_generation(gate),
            applied_generation,
            exclusion_markers_in_flight(gate),
        );
        let active = if start_allowed {
            None
        } else {
            runtime.active.take()
        };
        (start_allowed, active)
    };
    let Some((start_result, mut reservation)) =
        start_capture_mode_change_if_allowed(start_allowed, expected_generation, &state, || {
            start_new_segment(app, config.capture_mode)
        })
    else {
        if let Some(active) = active {
            discard_excluded_segment(app, active)?;
        } else {
            let active = state
                .inner
                .lock()
                .map_err(|error| error.to_string())?
                .active
                .take();
            if let Some(active) = active {
                discard_excluded_segment(app, active)?;
                return Ok(());
            }
            end_rewind_lease(app);
            let _ = app.emit(SCREEN_MEMORY_EVENT, ());
        }
        return Ok(());
    };
    let next = match start_result {
        Ok(next) => next,
        Err(start_error) => {
            let exclusion_observed = reservation.exclusion_observed_since_reservation(&state);
            let (active, exclusion_active) = {
                let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
                let should_stop_active = runtime.exclusion_active
                    || exclusion_observed
                    || runtime.active.as_ref().is_some_and(|active| {
                        exclusion_is_tainted(&active.exclusion_state)
                            || failed_mode_change_recovery(active.capture_mode, config.capture_mode)
                                == FailedModeChangeRecovery::StopActive
                    });
                (
                    should_stop_active.then(|| runtime.active.take()).flatten(),
                    runtime.exclusion_active,
                )
            };
            if let Some(active) = active {
                if exclusion_active
                    || reservation.exclusion_observed_since_reservation(&state)
                    || exclusion_is_tainted(&active.exclusion_state)
                {
                    if let Err(error) = discard_excluded_segment(app, active) {
                        record_error(app, error);
                    }
                } else {
                    let ended_at = Instant::now();
                    let ended_at_iso = now_iso();
                    let gap_started_at = active.started_at;
                    let capture_mode = active.capture_mode;
                    let segment_id = active.id.clone();
                    let paths = vec![
                        active.path.clone(),
                        audio_sidecar_path(&active.path, "system"),
                        audio_sidecar_path(&active.path, "microphone"),
                    ];
                    let finalize_result =
                        match finalize_active_segment_at(app, active, ended_at, ended_at_iso) {
                            Ok(segment) if reservation.release_if_clear(&state) => {
                                persist_finalized_segment(app, segment)
                            }
                            Ok(segment) => discard_finalized_excluded_segment(
                                app,
                                segment,
                                gap_started_at,
                                capture_mode,
                            ),
                            Err(_) if reservation.exclusion_observed_since_reservation(&state) => {
                                discard_excluded_mode_change_artifacts(
                                    app,
                                    &segment_id,
                                    &paths,
                                    gap_started_at,
                                    capture_mode,
                                )
                            }
                            Err(error) => Err(error),
                        };
                    end_rewind_lease(app);
                    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
                    if let Err(error) = finalize_result {
                        record_error(app, error);
                    }
                }
            }
            return Err(start_error);
        }
    };
    if let Some(reason) = sample_active_window(config).1 {
        mark_active_segment_exclusion_tainted(app);
        append_event(app, coverage_gap_event(reason));
    }
    let (active, exclusion_active) = {
        let state = app.state::<ScreenMemoryState>();
        let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
        (runtime.active.take(), runtime.exclusion_active)
    };
    let Some(active) = active else {
        discard_active_segment(next);
        return Err("Screen Memory capture changed during a mode transition.".into());
    };
    if exclusion_active
        || reservation.exclusion_observed_since_reservation(&state)
        || exclusion_is_tainted(&active.exclusion_state)
    {
        let next_id = next.id.clone();
        let next_gap_started_at = next.started_at;
        let next_capture_mode = next.capture_mode;
        discard_active_segment(next);
        let next_artifacts_result = discard_segment_artifacts(app, &next_id);
        let next_gap_result =
            state
                .inner
                .lock()
                .map_err(|error| error.to_string())
                .map(|mut runtime| {
                    begin_exclusion_gap(&mut runtime, next_gap_started_at, next_capture_mode)
                });
        let active_cleanup_result = discard_excluded_segment(app, active);
        return next_artifacts_result
            .and(next_gap_result)
            .and(active_cleanup_result);
    }

    // Keep the old stream live until the replacement is ready, then join the
    // metadata ranges at that boundary so mode changes do not create holes.
    let ended_at = next.started_at;
    let ended_at_iso = next.started_at_iso.clone();
    let gap_started_at = active.started_at;
    let capture_mode = active.capture_mode;
    let segment_id = active.id.clone();
    let paths = vec![
        active.path.clone(),
        audio_sidecar_path(&active.path, "system"),
        audio_sidecar_path(&active.path, "microphone"),
    ];
    end_rewind_lease(app);
    let install_result = install_mode_change_segment(app, next, &state, &mut reservation);
    let finalize_result = if let Some(reason) = sample_active_window(config).1 {
        mark_active_segment_exclusion_tainted(app);
        append_event(app, coverage_gap_event(reason));
        discard_active_segment(active);
        discard_excluded_mode_change_artifacts(
            app,
            &segment_id,
            &paths,
            gap_started_at,
            capture_mode,
        )
    } else {
        match finalize_active_segment_at(app, active, ended_at, ended_at_iso) {
            Ok(segment) if reservation.release_if_clear(&state) => {
                persist_finalized_segment(app, segment)
            }
            Ok(segment) => {
                discard_finalized_excluded_segment(app, segment, gap_started_at, capture_mode)
            }
            Err(_) if reservation.exclusion_observed_since_reservation(&state) => {
                discard_excluded_mode_change_artifacts(
                    app,
                    &segment_id,
                    &paths,
                    gap_started_at,
                    capture_mode,
                )
            }
            Err(error) => Err(error),
        }
    };
    if let Err(error) = finalize_result {
        record_error(app, error);
    }
    install_result
}

fn install_rotated_segment(app: &AppHandle, next: ActiveScreenMemorySegment) -> Result<(), String> {
    let capture_mode = next.capture_mode;
    let mut next = Some(next);
    let installed = {
        let state = app.state::<ScreenMemoryState>();
        let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
        let still_running = guard
            .worker_stop
            .as_ref()
            .map(|stop| !stop.load(Ordering::Relaxed))
            .unwrap_or(false);
        if still_running && guard.active.is_none() {
            guard.active = next.take();
            guard.last_error = None;
            true
        } else {
            false
        }
    };
    if !installed {
        if let Some(next) = next {
            discard_active_segment(next);
        }
    }

    if installed {
        let needs_lease = app
            .state::<ScreenMemoryState>()
            .inner
            .lock()
            .ok()
            .is_some_and(|runtime| runtime.rewind_lease_id.is_none());
        if needs_lease {
            start_rewind_lease(app, capture_mode)?;
        }
    }

    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    Ok(())
}

fn install_mode_change_segment(
    app: &AppHandle,
    next: ActiveScreenMemorySegment,
    state: &ScreenMemoryState,
    reservation: &mut CaptureModeChangeStartReservation,
) -> Result<(), String> {
    let capture_mode = next.capture_mode;
    let mut next = Some(next);
    let installed = match state.inner.lock() {
        Ok(mut guard) => {
            let still_running = guard
                .worker_stop
                .as_ref()
                .map(|stop| !stop.load(Ordering::Relaxed))
                .unwrap_or(false);
            // A marker that wins after gate release must wait here and taint the installed segment.
            if still_running && guard.active.is_none() && reservation.release_if_clear(state) {
                guard.active = next.take();
                guard.last_error = None;
                true
            } else {
                false
            }
        }
        Err(error) => {
            if let Some(next) = next.take() {
                discard_active_segment(next);
            }
            return Err(error.to_string());
        }
    };
    if !installed {
        if let Some(next) = next {
            discard_active_segment(next);
        }
    } else {
        let needs_lease = state
            .inner
            .lock()
            .ok()
            .is_some_and(|runtime| runtime.rewind_lease_id.is_none());
        if needs_lease {
            start_rewind_lease(app, capture_mode)?;
        }
    }

    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    Ok(())
}

fn fence_rotate_segment(
    app: &AppHandle,
    active: ActiveScreenMemorySegment,
) -> Result<(ScreenMemorySegmentMetadata, ActiveScreenMemorySegment), ActiveScreenMemorySegment> {
    #[cfg(not(target_os = "macos"))]
    {
        let _ = app;
        Err(active)
    }
    #[cfg(target_os = "macos")]
    {
        let next_id = next_segment_id();
        let Ok(next_path) = segment_media_path(app, &next_id, "mp4") else {
            return Err(active);
        };
        let Ok(fence) = active.backend.request_fragment_fence(next_path.clone()) else {
            return Err(active);
        };
        let Ok(closed) =
            NativeFullscreenBackend::await_fragment_fence(fence, Duration::from_secs(15))
        else {
            return Err(active);
        };
        let boundary = Instant::now();
        let Ok(segment) = finalize_fenced_segment(&active, closed.path, boundary) else {
            return Err(active);
        };
        let next = ActiveScreenMemorySegment {
            id: next_id,
            path: next_path,
            mime_type: MP4_RECORDING_MIME_TYPE,
            backend: active.backend,
            started_at: boundary,
            started_at_iso: now_iso(),
            width: active.width,
            height: active.height,
            capture_mode: active.capture_mode,
            capture_profile: active.capture_profile,
            exclusion_state: Arc::new(AtomicU8::new(0)),
            graph_epoch_id: active.graph_epoch_id,
            graph_started_elapsed_ms: graph_elapsed_ms(app, boundary),
        };
        Ok((segment, next))
    }
}

fn stop_active_segment(app: &AppHandle) -> Result<Option<ScreenMemorySegmentMetadata>, String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    stop_active_segment_inner(app)
}

pub(crate) fn suspend_physical_capture(
    app: &AppHandle,
    on_suspend: impl FnOnce(),
) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    on_suspend();
    let exclusion_active = state
        .inner
        .lock()
        .map_err(|error| error.to_string())?
        .exclusion_active;
    if !exclusion_active {
        suspend_active_segment_inner(app)?;
    }
    Ok(())
}

pub(crate) fn resume_physical_capture(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    if let Some(suspended) = take_suspended_active_segment(app)? {
        let finalize_app = app.clone();
        let generation = state.history_clear.generation();
        eprintln!("[clips-tray] finalizing suspended Screen Memory segment in background");
        tauri::async_runtime::spawn_blocking(move || {
            if let Err(error) =
                finalize_suspended_unless_cleared(&finalize_app, suspended, generation)
            {
                record_error(&finalize_app, error);
            }
        });
    }
    let config = normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
    let exclusion_active = state
        .inner
        .lock()
        .map_err(|error| error.to_string())?
        .exclusion_active;
    if config.enabled && !config.paused && !exclusion_active {
        ensure_running_inner(app, &config)?;
    }
    Ok(())
}

fn finalize_suspended_unless_cleared(
    app: &AppHandle,
    suspended: SuspendedScreenMemorySegment,
    generation: u64,
) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let Some(_writes) = state.history_clear.lock_unless_cleared(generation)? else {
        let segment_id = suspended.active.id.clone();
        discard_active_segment(suspended.active);
        return discard_segment_artifacts(app, &segment_id);
    };
    finalize_suspended_segment(app, suspended)
}

fn finalize_suspended_segment(
    app: &AppHandle,
    suspended: SuspendedScreenMemorySegment,
) -> Result<(), String> {
    let segment = finalize_active_segment_at(
        app,
        suspended.active,
        suspended.ended_at,
        suspended.ended_at_iso,
    )?;
    persist_finalized_segment(app, segment)?;
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    Ok(())
}

fn stop_active_segment_inner(
    app: &AppHandle,
) -> Result<Option<ScreenMemorySegmentMetadata>, String> {
    let (active, exclusion_gap) = take_active_segment(app)?;

    if let Some(gap) = exclusion_gap {
        record_source_coverage_gap(app, gap, Instant::now());
    }

    let Some(active) = active else {
        if let Some(suspended) = take_suspended_active_segment(app)? {
            let segment = finalize_active_segment_at(
                app,
                suspended.active,
                suspended.ended_at,
                suspended.ended_at_iso,
            )?;
            persist_finalized_segment(app, segment.clone())?;
            end_rewind_lease(app);
            let _ = app.emit(SCREEN_MEMORY_EVENT, ());
            return Ok(Some(segment));
        }
        end_rewind_lease(app);
        let _ = app.emit(SCREEN_MEMORY_EVENT, ());
        return Ok(None);
    };

    if exclusion_is_tainted(&active.exclusion_state) {
        let gap = active_exclusion_gap(active.started_at, active.capture_mode);
        let segment_id = active.id.clone();
        discard_active_segment(active);
        discard_segment_artifacts(app, &segment_id)?;
        record_source_coverage_gap(app, gap, Instant::now());
        end_rewind_lease(app);
        let _ = app.emit(SCREEN_MEMORY_EVENT, ());
        return Ok(None);
    }

    let result = finalize_active_segment(app, active).and_then(|segment| {
        persist_finalized_segment(app, segment.clone())?;
        Ok(segment)
    });
    end_rewind_lease(app);
    let segment = result?;
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    Ok(Some(segment))
}

fn suspend_active_segment_inner(app: &AppHandle) -> Result<(), String> {
    let (active, exclusion_gap) = take_active_segment(app)?;

    if let Some(gap) = exclusion_gap {
        record_source_coverage_gap(app, gap, Instant::now());
    }

    let Some(active) = active else {
        end_rewind_lease(app);
        let _ = app.emit(SCREEN_MEMORY_EVENT, ());
        return Ok(());
    };

    if exclusion_is_tainted(&active.exclusion_state) {
        let gap = active_exclusion_gap(active.started_at, active.capture_mode);
        let segment_id = active.id.clone();
        discard_active_segment(active);
        discard_segment_artifacts(app, &segment_id)?;
        record_source_coverage_gap(app, gap, Instant::now());
        end_rewind_lease(app);
        let _ = app.emit(SCREEN_MEMORY_EVENT, ());
        return Ok(());
    }

    let ended_at = Instant::now();
    let ended_at_iso = now_iso();
    let capture_source_paused = match active.backend.pause_capture_source() {
        Ok(paused) => paused,
        Err(error) => {
            eprintln!(
                "[screen-memory] custom capture pause failed; falling back to durable segment finalization: {error}"
            );
            false
        }
    };
    if capture_source_paused {
        let state = app.state::<ScreenMemoryState>();
        let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
        runtime.suspended_active = Some(SuspendedScreenMemorySegment {
            active,
            ended_at,
            ended_at_iso,
        });
        drop(runtime);
        end_rewind_lease(app);
        let _ = app.emit(SCREEN_MEMORY_EVENT, ());
        return Ok(());
    }

    let result = match fence_rotate_segment(app, active) {
        Ok((segment, next)) => {
            discard_active_segment(next);
            persist_finalized_segment(app, segment)
        }
        Err(active) => finalize_active_segment(app, active)
            .and_then(|segment| persist_finalized_segment(app, segment)),
    };
    end_rewind_lease(app);
    result?;
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
    Ok(())
}

fn take_active_segment(
    app: &AppHandle,
) -> Result<
    (
        Option<ActiveScreenMemorySegment>,
        Option<ActiveExclusionGap>,
    ),
    String,
> {
    let state = app.state::<ScreenMemoryState>();
    let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
    if let Some(stop) = guard.worker_stop.take() {
        stop.store(true, Ordering::Relaxed);
    }
    guard.exclusion_active = false;
    Ok((guard.active.take(), guard.exclusion_gap.take()))
}

fn take_suspended_active_segment(
    app: &AppHandle,
) -> Result<Option<SuspendedScreenMemorySegment>, String> {
    let state = app.state::<ScreenMemoryState>();
    let mut guard = state.inner.lock().map_err(|error| error.to_string())?;
    Ok(guard.suspended_active.take())
}

fn persist_finalized_segment(
    app: &AppHandle,
    segment: ScreenMemorySegmentMetadata,
) -> Result<(), String> {
    write_segment_metadata(app, &segment)?;
    let config = normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
    enqueue_segment_ocr(app, segment.clone(), config.sample_interval_seconds);
    prune_segments(app, &config)?;
    Ok(())
}

fn stop_active_segment_if_matches(app: &AppHandle, segment_id: &str) -> Result<(), String> {
    let active_matches = {
        let state = app.state::<ScreenMemoryState>();
        let guard = state.inner.lock().map_err(|e| e.to_string())?;
        guard
            .active
            .as_ref()
            .map(|active| active.id == sanitize_segment_id(segment_id))
            .unwrap_or(false)
    };
    if active_matches {
        stop_active_segment(app)?;
    }
    Ok(())
}

fn start_new_segment(
    app: &AppHandle,
    capture_mode: RewindCaptureMode,
) -> Result<ActiveScreenMemorySegment, String> {
    #[cfg(not(target_os = "macos"))]
    {
        let _ = app;
        Err("Screen Memory capture is currently macOS-only.".to_string())
    }

    #[cfg(target_os = "macos")]
    {
        let dir = screen_memory_dir(app)?;
        if let Some(free) = native_screen::free_disk_bytes(&dir) {
            if free < DISK_SPACE_BLOCK_BYTES {
                return Err(format!(
                    "Not enough disk space to start Screen Memory. Free up at least {} and try again (currently {} free).",
                    native_screen::format_mb(DISK_SPACE_BLOCK_BYTES),
                    native_screen::format_mb(free)
                ));
            }
        }

        let id = next_segment_id();
        let target_display_id = native_screen::tray_display_id(app);
        let mp4_path = segment_media_path(app, &id, "mp4")?;
        let _ = std::fs::remove_file(&mp4_path);
        let (fallback_width, fallback_height) = native_screen::primary_monitor_size(app);

        let visuals_audio = capture_mode == RewindCaptureMode::VisualsAudio;
        let requested_profile = starting_capture_profile(app);
        match native_screen::start_segmented_custom_screencapturekit_backend_at(
            app,
            &mp4_path,
            visuals_audio,
            visuals_audio,
            None,
            None,
            target_display_id,
            None,
            None,
            None,
            false,
            requested_profile,
        ) {
            Ok((backend, width, height)) => {
                let started_at = Instant::now();
                return Ok(ActiveScreenMemorySegment {
                    id,
                    path: mp4_path,
                    mime_type: MP4_RECORDING_MIME_TYPE,
                    backend,
                    started_at,
                    started_at_iso: now_iso(),
                    width: width.or(fallback_width),
                    height: height.or(fallback_height),
                    capture_mode,
                    capture_profile: requested_profile,
                    exclusion_state: Arc::new(AtomicU8::new(0)),
                    graph_epoch_id: graph_epoch_id(app),
                    graph_started_elapsed_ms: graph_elapsed_ms(app, started_at),
                });
            }
            Err(sck_err) => {
                if visuals_audio {
                    record_requested_source_gaps(app, capture_mode);
                    let _ = std::fs::remove_file(&mp4_path);
                    return Err(format!(
                        "Screen Memory visuals + audio could not start its required ScreenCaptureKit screen, system-audio, and microphone sources: {sck_err}"
                    ));
                }
                eprintln!(
                    "[clips-tray] Screen Memory ScreenCaptureKit unavailable; falling back to screencapture: {sck_err}"
                );
                let _ = std::fs::remove_file(&mp4_path);
            }
        }

        let mov_path = segment_media_path(app, &id, "mov")?;
        let _ = std::fs::remove_file(&mov_path);
        let (backend, width, height) = native_screen::start_screencapture_backend_at(
            app,
            &mov_path,
            false,
            target_display_id,
            None,
        )?;
        let started_at = Instant::now();
        Ok(ActiveScreenMemorySegment {
            id,
            path: mov_path,
            mime_type: QUICKTIME_RECORDING_MIME_TYPE,
            backend,
            started_at,
            started_at_iso: now_iso(),
            width: width.or(fallback_width),
            height: height.or(fallback_height),
            capture_mode,
            // The legacy fallback has no cadence control and must never be
            // represented as the flagged passive profile.
            capture_profile: native_screen::NativeCaptureProfile::rewind(false),
            exclusion_state: Arc::new(AtomicU8::new(0)),
            graph_epoch_id: graph_epoch_id(app),
            graph_started_elapsed_ms: graph_elapsed_ms(app, started_at),
        })
    }
}

fn requested_sources(capture_mode: RewindCaptureMode) -> Vec<CaptureSource> {
    match capture_mode {
        RewindCaptureMode::Visuals => vec![CaptureSource::Screen],
        RewindCaptureMode::VisualsAudio => vec![
            CaptureSource::Screen,
            CaptureSource::SystemAudio,
            CaptureSource::Microphone,
        ],
    }
}

fn start_rewind_lease(app: &AppHandle, capture_mode: RewindCaptureMode) -> Result<(), String> {
    let lease = {
        let graph = app.state::<CaptureGraphState>();
        let mut graph = graph.0.lock().map_err(|err| err.to_string())?;
        graph
            .start_consumer(CaptureConsumer::Rewind, requested_sources(capture_mode))
            .map_err(capture_graph_error)?
    };
    let state = app.state::<ScreenMemoryState>();
    let mut runtime = state.inner.lock().map_err(|err| err.to_string())?;
    runtime.rewind_lease_id = Some(lease.id);
    Ok(())
}

fn end_rewind_lease(app: &AppHandle) {
    let lease_id = app
        .state::<ScreenMemoryState>()
        .inner
        .lock()
        .ok()
        .and_then(|mut runtime| runtime.rewind_lease_id.take());
    if let Some(lease_id) = lease_id {
        let graph_state = app.state::<CaptureGraphState>();
        if let Ok(mut graph) = graph_state.0.lock() {
            if let Err(err) = graph.end_consumer(&lease_id) {
                eprintln!("[clips-tray] Screen Memory Rewind lease close failed: {err}");
            }
        };
    }
}

fn record_requested_source_gaps(app: &AppHandle, capture_mode: RewindCaptureMode) {
    let now = Instant::now();
    let graph_state = app.state::<CaptureGraphState>();
    let Ok(mut graph) = graph_state.0.lock() else {
        return;
    };
    for source in requested_sources(capture_mode) {
        if let Err(err) =
            graph.record_coverage_gap_at(source, CoverageGapReason::ProducerUnavailable, now, now)
        {
            eprintln!("[clips-tray] Screen Memory coverage gap record failed: {err}");
        }
    }
}

fn capture_graph_error(error: CaptureGraphError) -> String {
    format!("Screen Memory capture graph error: {error}")
}

fn graph_elapsed_ms(app: &AppHandle, instant: Instant) -> u64 {
    app.try_state::<CaptureGraphState>()
        .and_then(|state| {
            state
                .0
                .lock()
                .ok()
                .and_then(|graph| graph.status_at(instant).ok())
        })
        .map(|status| status.graph_elapsed_ms)
        .unwrap_or_default()
}

fn graph_epoch_id(app: &AppHandle) -> String {
    app.try_state::<CaptureGraphState>()
        .and_then(|state| state.0.lock().ok().map(|graph| graph.epoch_id()))
        .unwrap_or_default()
}

fn discard_active_segment(mut active: ActiveScreenMemorySegment) {
    let _ = native_screen::stop_native_recording(&mut active.backend, false);
    let _ = std::fs::remove_file(&active.path);
    let _ = std::fs::remove_file(audio_sidecar_path(&active.path, "system"));
    let _ = std::fs::remove_file(audio_sidecar_path(&active.path, "microphone"));
}

fn finalize_active_segment(
    app: &AppHandle,
    active: ActiveScreenMemorySegment,
) -> Result<ScreenMemorySegmentMetadata, String> {
    let ended_at = Instant::now();
    finalize_active_segment_at(app, active, ended_at, now_iso())
}

fn finalize_active_segment_at(
    app: &AppHandle,
    mut active: ActiveScreenMemorySegment,
    ended_at: Instant,
    ended_at_iso: String,
) -> Result<ScreenMemorySegmentMetadata, String> {
    let stop_error = native_screen::stop_native_recording(&mut active.backend, true).err();
    let duration_ms = ended_at
        .saturating_duration_since(active.started_at)
        .as_millis();
    let video_bytes = std::fs::metadata(&active.path)
        .map_err(|e| {
            let suffix = stop_error
                .as_ref()
                .map(|err| format!(" after stop error: {err}"))
                .unwrap_or_default();
            format!("Screen Memory segment missing{suffix}: {e}")
        })?
        .len();
    if video_bytes == 0 {
        let _ = std::fs::remove_file(&active.path);
        return Err(stop_error.unwrap_or_else(|| {
            "Screen Memory segment produced an empty file with no more specific backend error."
                .to_string()
        }));
    }
    let (system_audio_path, microphone_path) =
        existing_audio_sidecars(&active.path, active.capture_mode);
    let bytes = media_unit_bytes(
        &active.path,
        system_audio_path.as_deref(),
        microphone_path.as_deref(),
    );

    let corrupt = if active.mime_type == MP4_RECORDING_MIME_TYPE
        || active.mime_type == QUICKTIME_RECORDING_MIME_TYPE
    {
        native_screen::mp4_has_moov(&active.path) == Some(false)
    } else {
        false
    };
    let error =
        if corrupt {
            Some(stop_error.unwrap_or_else(|| {
                "Screen Memory segment is missing playback metadata.".to_string()
            }))
        } else {
            stop_error
        };

    Ok(ScreenMemorySegmentMetadata {
        id: active.id,
        file_name: active
            .path
            .file_name()
            .map(|value| value.to_string_lossy().to_string())
            .unwrap_or_default(),
        path: active.path,
        mime_type: active.mime_type.to_string(),
        started_at: active.started_at_iso,
        ended_at: ended_at_iso,
        duration_ms,
        width: active.width,
        height: active.height,
        bytes,
        system_audio_path,
        microphone_path,
        corrupt,
        error,
        capture_mode: active.capture_mode,
        exclusion_tainted: exclusion_is_tainted(&active.exclusion_state),
        graph_epoch_id: Some(active.graph_epoch_id),
        graph_started_elapsed_ms: active.graph_started_elapsed_ms,
        graph_ended_elapsed_ms: graph_elapsed_ms(app, ended_at),
    })
}

fn finalize_fenced_segment(
    active: &ActiveScreenMemorySegment,
    closed_path: PathBuf,
    ended_at: Instant,
) -> Result<ScreenMemorySegmentMetadata, String> {
    let video_bytes = std::fs::metadata(&closed_path)
        .map_err(|error| format!("fenced Screen Memory segment missing: {error}"))?
        .len();
    if video_bytes == 0 {
        return Err("fenced Screen Memory segment produced an empty file.".to_string());
    }
    let (system_audio_path, microphone_path) =
        existing_audio_sidecars(&closed_path, active.capture_mode);
    let bytes = media_unit_bytes(
        &closed_path,
        system_audio_path.as_deref(),
        microphone_path.as_deref(),
    );
    Ok(ScreenMemorySegmentMetadata {
        id: active.id.clone(),
        file_name: closed_path
            .file_name()
            .map(|value| value.to_string_lossy().to_string())
            .unwrap_or_default(),
        path: closed_path.clone(),
        mime_type: MP4_RECORDING_MIME_TYPE.to_string(),
        started_at: active.started_at_iso.clone(),
        ended_at: now_iso(),
        duration_ms: active.started_at.elapsed().as_millis(),
        width: active.width,
        height: active.height,
        bytes,
        system_audio_path,
        microphone_path,
        corrupt: native_screen::mp4_has_moov(&closed_path) == Some(false),
        error: None,
        capture_mode: active.capture_mode,
        exclusion_tainted: exclusion_is_tainted(&active.exclusion_state),
        graph_epoch_id: Some(active.graph_epoch_id.clone()),
        graph_started_elapsed_ms: active.graph_started_elapsed_ms,
        graph_ended_elapsed_ms: active
            .graph_started_elapsed_ms
            .saturating_add(ended_at.duration_since(active.started_at).as_millis() as u64),
    })
}

fn enqueue_segment_ocr(
    app: &AppHandle,
    segment: ScreenMemorySegmentMetadata,
    sample_interval_seconds: u64,
) {
    if !segment_derivatives_eligible(&segment) {
        return;
    }
    if let Err(error) = write_ocr_status(
        app,
        &segment.id,
        &crate::screen_memory_ocr::ScreenMemoryOcrIndexStatus::pending(),
    ) {
        record_error(app, error);
        return;
    }
    let should_start = app.try_state::<ScreenMemoryState>().is_some_and(|state| {
        state
            .inner
            .lock()
            .map(|mut runtime| {
                if runtime.ocr_cancelled_segments.contains(&segment.id) {
                    return false;
                }
                runtime.ocr_queue.push_back(ScreenMemoryOcrJob {
                    segment,
                    sample_interval_seconds,
                });
                if runtime.ocr_worker_running {
                    false
                } else {
                    runtime.ocr_worker_running = true;
                    true
                }
            })
            .unwrap_or(false)
    });
    if should_start {
        let app = app.clone();
        std::thread::spawn(move || run_ocr_queue(app));
    }
}

fn run_ocr_queue(app: AppHandle) {
    loop {
        let Some(state) = app.try_state::<ScreenMemoryState>() else {
            return;
        };
        let job = {
            let Ok(mut runtime) = state.inner.lock() else {
                return;
            };
            let Some(job) = take_next_ocr_job(&mut runtime) else {
                return;
            };
            job
        };
        let state = app.state::<ScreenMemoryState>();
        let Ok(_indexing) = state.indexing.lock() else {
            return;
        };
        let _ = run_ocr_job(&app, job);
        if let Ok(mut runtime) = state.inner.lock() {
            if let Some(segment_id) = runtime.ocr_active_segment.take() {
                runtime.ocr_cancelled_segments.remove(&segment_id);
            }
        };
    }
}

fn take_next_ocr_job(runtime: &mut ScreenMemoryRuntime) -> Option<ScreenMemoryOcrJob> {
    let job = runtime.ocr_queue.pop_front();
    if let Some(job) = job.as_ref() {
        runtime.ocr_active_segment = Some(job.segment.id.clone());
    } else {
        runtime.ocr_worker_running = false;
    }
    job
}

fn write_ocr_status(
    app: &AppHandle,
    segment_id: &str,
    status: &crate::screen_memory_ocr::ScreenMemoryOcrIndexStatus,
) -> Result<(), String> {
    let data = serde_json::to_vec_pretty(status)
        .map_err(|err| format!("screen memory OCR status encode failed: {err}"))?;
    let state = app.state::<ScreenMemoryState>();
    let runtime = state.inner.lock().map_err(|error| error.to_string())?;
    if runtime.ocr_cancelled_segments.contains(segment_id) {
        return Ok(());
    }
    std::fs::write(segment_ocr_status_path(app, segment_id)?, data)
        .map_err(|err| format!("screen memory OCR status write failed: {err}"))
}

fn write_ocr_rows(
    app: &AppHandle,
    segment_id: &str,
    rows: &[crate::screen_memory_ocr::ScreenMemoryOcrRow],
) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let runtime = state.inner.lock().map_err(|error| error.to_string())?;
    if runtime.ocr_cancelled_segments.contains(segment_id) {
        return Ok(());
    }
    let rows_path = segment_ocr_rows_path(app, segment_id)?;
    let mut file = File::create(rows_path)
        .map_err(|err| format!("screen memory OCR rows open failed: {err}"))?;
    for row in rows {
        serde_json::to_writer(&mut file, row)
            .map_err(|err| format!("screen memory OCR row encode failed: {err}"))?;
        file.write_all(b"\n")
            .map_err(|err| format!("screen memory OCR row write failed: {err}"))?;
    }
    Ok(())
}

fn run_ocr_job(app: &AppHandle, job: ScreenMemoryOcrJob) -> Result<(), String> {
    let started_at = now_iso();
    if !job.segment.path.exists() {
        return Ok(());
    }
    if job.segment.exclusion_tainted {
        return write_ocr_status(
            app,
            &job.segment.id,
            &crate::screen_memory_ocr::ScreenMemoryOcrIndexStatus::skipped(now_iso()),
        );
    }
    if job.segment.corrupt || job.segment.error.is_some() {
        return write_ocr_status(
            app,
            &job.segment.id,
            &crate::screen_memory_ocr::ScreenMemoryOcrIndexStatus::skipped(now_iso()),
        );
    }
    write_ocr_status(
        app,
        &job.segment.id,
        &crate::screen_memory_ocr::ScreenMemoryOcrIndexStatus::indexing(started_at.clone()),
    )?;
    let attempted = crate::screen_memory_ocr::requested_frame_offsets(
        job.segment.duration_ms as u64,
        job.sample_interval_seconds,
    )
    .len();
    match crate::screen_memory_ocr::recognize_segment(
        &job.segment.path,
        &job.segment.id,
        DateTime::parse_from_rfc3339(&job.segment.started_at)
            .map_err(|_| "segment start timestamp unavailable".to_string())?
            .with_timezone(&Utc),
        job.sample_interval_seconds,
    ) {
        Ok(rows) => {
            write_ocr_rows(app, &job.segment.id, &rows)?;
            let result = write_ocr_status(
                app,
                &job.segment.id,
                &crate::screen_memory_ocr::ScreenMemoryOcrIndexStatus::ready(
                    attempted,
                    rows.len(),
                    started_at,
                    now_iso(),
                ),
            );
            let _ = refresh_rewind_chapters(app);
            result
        }
        Err(error) => {
            let result = write_ocr_status(
                app,
                &job.segment.id,
                &crate::screen_memory_ocr::ScreenMemoryOcrIndexStatus::failed(
                    attempted,
                    0,
                    started_at,
                    now_iso(),
                    error,
                ),
            );
            let _ = refresh_rewind_chapters(app);
            result
        }
    }
}

fn enqueue_segment_transcript(app: &AppHandle, segment: ScreenMemorySegmentMetadata) {
    use crate::screen_memory_transcript::ScreenMemoryTranscriptStatus;

    if !segment_transcript_eligible(&segment) {
        if let Err(error) = write_transcript_status(
            app,
            &segment.id,
            &ScreenMemoryTranscriptStatus::skipped(now_iso()),
        ) {
            record_error(app, error);
        }
        return;
    }
    if let Err(error) =
        write_transcript_status(app, &segment.id, &ScreenMemoryTranscriptStatus::pending())
    {
        record_error(app, error);
        return;
    }
    let should_start = app
        .try_state::<ScreenMemoryState>()
        .is_some_and(|state| queue_transcript_job(&state, segment));
    if should_start {
        let app = app.clone();
        std::thread::spawn(move || run_transcript_queue(app));
    }
}

/// Queues a transcript job and says whether a worker must be started for it.
fn queue_transcript_job(state: &ScreenMemoryState, segment: ScreenMemorySegmentMetadata) -> bool {
    let Ok(mut runtime) = state.inner.lock() else {
        return false;
    };
    if runtime.transcript_cancelled_segments.contains(&segment.id) {
        return false;
    }
    runtime
        .transcript_queue
        .push_back(ScreenMemoryTranscriptJob {
            segment,
            not_before: None,
        });
    if runtime.transcript_worker_running {
        state.transcript_wake.notify_one();
        false
    } else {
        runtime.transcript_worker_running = true;
        true
    }
}

fn segment_derivatives_eligible(segment: &ScreenMemorySegmentMetadata) -> bool {
    !segment.exclusion_tainted
}

fn segment_transcript_eligible(segment: &ScreenMemorySegmentMetadata) -> bool {
    segment.capture_mode == RewindCaptureMode::VisualsAudio
        && segment_derivatives_eligible(segment)
        && !segment.corrupt
        && segment.error.is_none()
        && segment
            .system_audio_path
            .as_ref()
            .is_some_and(|path| path.exists())
        && segment
            .microphone_path
            .as_ref()
            .is_some_and(|path| path.exists())
}

fn run_transcript_queue(app: AppHandle) {
    loop {
        let Some(state) = app.try_state::<ScreenMemoryState>() else {
            return;
        };
        let Some(job) = wait_for_due_transcript_job(&state) else {
            return;
        };
        let outcome = {
            let Ok(_indexing) = state.indexing.lock() else {
                return;
            };
            run_transcript_job(&app, &job)
        };
        if matches!(outcome, Ok(TranscriptJobOutcome::Deferred)) {
            if let Ok(mut runtime) = state.inner.lock() {
                requeue_deferred_transcript(
                    &mut runtime,
                    job,
                    Instant::now() + TRANSCRIPT_RETRY_AFTER,
                );
            }
            continue;
        }
        if let Ok(mut runtime) = state.inner.lock() {
            if let Some(segment_id) = runtime.transcript_active_segment.take() {
                runtime.transcript_cancelled_segments.remove(&segment_id);
            }
        };
    }
}

/// Puts a deferred job back at the front of the queue, not due before
/// `not_before`, unless its segment was deleted while it ran: a delete marks
/// the active job cancelled. Once queued, a delete removes it from the queue,
/// so it leaves no file.
fn requeue_deferred_transcript(
    runtime: &mut ScreenMemoryRuntime,
    mut job: ScreenMemoryTranscriptJob,
    not_before: Instant,
) {
    runtime.transcript_active_segment = None;
    let cancelled = runtime
        .transcript_cancelled_segments
        .remove(&job.segment.id);
    if !cancelled && job.segment.path.exists() {
        job.not_before = Some(not_before);
        runtime.transcript_queue.push_front(job);
    }
}

enum NextTranscriptJob {
    Due(ScreenMemoryTranscriptJob),
    /// Every queued job was deferred; the earliest is due at this instant.
    WaitUntil(Instant),
    Idle,
}

/// Takes the first queued job that is due, marking it active in the same
/// mutation. An empty queue marks the worker stopped.
fn take_next_transcript_job(runtime: &mut ScreenMemoryRuntime, now: Instant) -> NextTranscriptJob {
    let due = runtime
        .transcript_queue
        .iter()
        .position(|job| job.not_before.is_none_or(|at| at <= now));
    if let Some(job) = due.and_then(|index| runtime.transcript_queue.remove(index)) {
        runtime.transcript_active_segment = Some(job.segment.id.clone());
        return NextTranscriptJob::Due(job);
    }
    match runtime
        .transcript_queue
        .iter()
        .filter_map(|job| job.not_before)
        .min()
    {
        Some(at) => NextTranscriptJob::WaitUntil(at),
        None => {
            runtime.transcript_worker_running = false;
            NextTranscriptJob::Idle
        }
    }
}

/// Blocks until a queued job is due, or returns `None` once the queue is
/// empty and the worker is marked stopped.
fn wait_for_due_transcript_job(state: &ScreenMemoryState) -> Option<ScreenMemoryTranscriptJob> {
    let mut runtime = state.inner.lock().ok()?;
    loop {
        match take_next_transcript_job(&mut runtime, Instant::now()) {
            NextTranscriptJob::Due(job) => return Some(job),
            NextTranscriptJob::WaitUntil(at) => {
                let wait = at.saturating_duration_since(Instant::now());
                runtime = state.transcript_wake.wait_timeout(runtime, wait).ok()?.0;
            }
            NextTranscriptJob::Idle => return None,
        }
    }
}

fn write_transcript_status(
    app: &AppHandle,
    segment_id: &str,
    status: &crate::screen_memory_transcript::ScreenMemoryTranscriptStatus,
) -> Result<(), String> {
    let data = serde_json::to_vec_pretty(status)
        .map_err(|err| format!("screen memory transcript status encode failed: {err}"))?;
    let state = app.state::<ScreenMemoryState>();
    let runtime = state.inner.lock().map_err(|error| error.to_string())?;
    if runtime.transcript_cancelled_segments.contains(segment_id) {
        return Ok(());
    }
    std::fs::write(segment_transcript_status_path(app, segment_id)?, data)
        .map_err(|err| format!("screen memory transcript status write failed: {err}"))
}

fn write_transcript_rows(
    app: &AppHandle,
    segment_id: &str,
    rows: &[crate::screen_memory_transcript::ScreenMemoryTranscriptRow],
) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let runtime = state.inner.lock().map_err(|error| error.to_string())?;
    if runtime.transcript_cancelled_segments.contains(segment_id) {
        return Ok(());
    }
    let rows_path = segment_transcript_rows_path(app, segment_id)?;
    let mut file = File::create(rows_path)
        .map_err(|err| format!("screen memory transcript rows open failed: {err}"))?;
    for row in rows {
        serde_json::to_writer(&mut file, row)
            .map_err(|err| format!("screen memory transcript row encode failed: {err}"))?;
        file.write_all(b"\n")
            .map_err(|err| format!("screen memory transcript row write failed: {err}"))?;
    }
    Ok(())
}

/// How a transcript job ended.
#[derive(Debug, PartialEq, Eq)]
enum TranscriptJobOutcome {
    Finished,
    /// A meeting's runs hold the other local model, so the slot turned this
    /// one away. The segment is pending again and tries later.
    Deferred,
}

fn run_transcript_job(
    app: &AppHandle,
    job: &ScreenMemoryTranscriptJob,
) -> Result<TranscriptJobOutcome, String> {
    use crate::screen_memory_transcript::ScreenMemoryTranscriptStatus;

    if !segment_transcript_eligible(&job.segment) || !job.segment.path.exists() {
        return write_transcript_status(
            app,
            &job.segment.id,
            &ScreenMemoryTranscriptStatus::skipped(now_iso()),
        )
        .map(|()| TranscriptJobOutcome::Finished);
    }
    let started_at = now_iso();
    write_transcript_status(
        app,
        &job.segment.id,
        &ScreenMemoryTranscriptStatus::transcribing(started_at.clone()),
    )?;
    let segment_started_at = match DateTime::parse_from_rfc3339(&job.segment.started_at) {
        Ok(value) => value.with_timezone(&Utc),
        Err(_) => {
            return write_transcript_status(
                app,
                &job.segment.id,
                &ScreenMemoryTranscriptStatus::failed(
                    started_at,
                    now_iso(),
                    "segment start timestamp unavailable",
                ),
            )
            .map(|()| TranscriptJobOutcome::Finished)
        }
    };
    let duration_ms = u64::try_from(job.segment.duration_ms)
        .unwrap_or(crate::screen_memory_transcript::MAX_DURATION_MS.saturating_add(1));
    let mut rows = Vec::new();
    for (path, source) in [
        (job.segment.system_audio_path.as_ref(), "system-audio"),
        (job.segment.microphone_path.as_ref(), "microphone"),
    ] {
        let Some(path) = path else {
            return write_transcript_status(
                app,
                &job.segment.id,
                &ScreenMemoryTranscriptStatus::failed(
                    started_at,
                    now_iso(),
                    format!("{source} sidecar is unavailable"),
                ),
            )
            .map(|()| TranscriptJobOutcome::Finished);
        };
        match crate::screen_memory_transcript::transcribe_segment(
            app,
            path,
            &job.segment.id,
            source,
            0,
            segment_started_at,
            duration_ms,
            None,
        ) {
            Ok(mut source_rows) => rows.append(&mut source_rows),
            // Not a failure, and nothing was heard: the segment must not end
            // up failed, empty or ready, so it is pending until it is retried.
            #[cfg(target_os = "macos")]
            Err(error) if error == crate::transcribe_engine::OTHER_MODEL_IN_USE => {
                write_transcript_status(
                    app,
                    &job.segment.id,
                    &ScreenMemoryTranscriptStatus::pending(),
                )?;
                return Ok(TranscriptJobOutcome::Deferred);
            }
            Err(error) => {
                return write_transcript_status(
                    app,
                    &job.segment.id,
                    &ScreenMemoryTranscriptStatus::failed(started_at, now_iso(), error),
                )
                .map(|()| TranscriptJobOutcome::Finished)
            }
        }
    }
    rows.sort_by_key(|row| (row.start_ms, row.end_ms, row.source.clone()));
    write_transcript_rows(app, &job.segment.id, &rows)?;
    let result = write_transcript_status(
        app,
        &job.segment.id,
        &ScreenMemoryTranscriptStatus::ready(rows.len(), started_at, now_iso()),
    );
    let _ = refresh_rewind_chapters(app);
    result.map(|()| TranscriptJobOutcome::Finished)
}

fn write_segment_metadata(
    app: &AppHandle,
    segment: &ScreenMemorySegmentMetadata,
) -> Result<(), String> {
    let path = segment_metadata_path(app, &segment.id)?;
    let data = serde_json::to_vec_pretty(segment)
        .map_err(|e| format!("screen memory metadata encode failed: {e}"))?;
    std::fs::write(path, data).map_err(|e| format!("screen memory metadata write failed: {e}"))?;
    crate::rewind_clip::pin_finalized_segment_if_active(app, segment)?;
    enqueue_segment_transcript(app, segment.clone());
    refresh_rewind_chapters(app)?;
    Ok(())
}

fn refresh_rewind_chapters(app: &AppHandle) -> Result<(), String> {
    refresh_chapters_path(
        &app.state::<ScreenMemoryState>().chapters,
        &screen_memory_dir(app)?,
        || Ok((recent_segments(app, None)?, read_screen_memory_events(app)?)),
    )
}

fn refresh_chapters_path(
    chapters: &Mutex<()>,
    dir: &Path,
    read_history: impl FnOnce() -> Result<
        (Vec<ScreenMemorySegmentMetadata>, Vec<ScreenMemoryEvent>),
        String,
    >,
) -> Result<(), String> {
    let _chapters = chapters.lock().map_err(|error| error.to_string())?;
    let (segments, events) = read_history()?;
    crate::rewind_chapters::rebuild(dir, segments, events)
}

fn read_screen_memory_events(app: &AppHandle) -> Result<Vec<ScreenMemoryEvent>, String> {
    let path = screen_memory_events_path(app)?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let file = File::open(path).map_err(|e| format!("screen memory events open failed: {e}"))?;
    Ok(BufReader::new(file)
        .lines()
        .map_while(Result::ok)
        .filter_map(|line| serde_json::from_str(&line).ok())
        .collect())
}

fn read_segment_metadata_path(path: &Path) -> Result<ScreenMemorySegmentMetadata, String> {
    let data =
        std::fs::read(path).map_err(|e| format!("screen memory metadata read failed: {e}"))?;
    serde_json::from_slice(&data).map_err(|e| format!("screen memory metadata decode failed: {e}"))
}

fn recent_segments(
    app: &AppHandle,
    limit: Option<usize>,
) -> Result<Vec<ScreenMemorySegmentMetadata>, String> {
    let dir = screen_memory_dir(app)?;
    let mut segments = Vec::new();
    for entry in std::fs::read_dir(&dir)
        .map_err(|e| format!("screen memory directory read failed: {e}"))?
        .flatten()
    {
        let path = entry.path();
        if path.extension().and_then(|value| value.to_str()) != Some("json") {
            continue;
        }
        let Ok(segment) = read_segment_metadata_path(&path) else {
            continue;
        };
        if segment.path.exists() {
            segments.push(segment);
        } else {
            let _ = std::fs::remove_file(path);
        }
    }
    segments.sort_by(|a, b| b.ended_at.cmp(&a.ended_at));
    if let Some(limit) = limit {
        segments.truncate(limit);
    }
    Ok(segments)
}

pub(crate) fn finalized_segments(
    app: &AppHandle,
) -> Result<Vec<ScreenMemorySegmentMetadata>, String> {
    recent_segments(app, None)
}

pub(crate) fn finalized_segments_in_graph_interval(
    app: &AppHandle,
    started_elapsed_ms: u64,
    ended_elapsed_ms: u64,
) -> Result<Vec<ScreenMemorySegmentMetadata>, String> {
    if ended_elapsed_ms < started_elapsed_ms {
        return Ok(Vec::new());
    }
    let current_epoch = graph_epoch_id(app);
    recent_segments(app, None).map(|segments| {
        segments
            .into_iter()
            .filter(|segment| {
                segment_overlaps_graph_interval(
                    segment,
                    &current_epoch,
                    started_elapsed_ms,
                    ended_elapsed_ms,
                )
            })
            .collect()
    })
}

fn segment_overlaps_graph_interval(
    segment: &ScreenMemorySegmentMetadata,
    current_epoch: &str,
    started_elapsed_ms: u64,
    ended_elapsed_ms: u64,
) -> bool {
    segment.graph_epoch_id.as_deref() == Some(current_epoch)
        && segment.graph_started_elapsed_ms <= ended_elapsed_ms
        && segment.graph_ended_elapsed_ms >= started_elapsed_ms
}

pub(crate) fn pin_segment(app: &AppHandle, segment_id: &str, pin_id: &str) -> Result<(), String> {
    reserve_verified_segment(
        &app.state::<ScreenMemoryState>().inner,
        &segment_metadata_path(app, segment_id)?,
        &sanitize_segment_id(segment_id),
        pin_id,
    )
}

pub(crate) fn unpin_segment(app: &AppHandle, segment_id: &str, pin_id: &str) -> Result<(), String> {
    let state = app.state::<ScreenMemoryState>();
    let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
    runtime
        .segment_reservations
        .release(&sanitize_segment_id(segment_id), pin_id);
    Ok(())
}

fn reserve_verified_segment(
    runtime: &Mutex<ScreenMemoryRuntime>,
    metadata_path: &Path,
    segment_id: &str,
    pin_id: &str,
) -> Result<(), String> {
    runtime
        .lock()
        .map_err(|error| error.to_string())?
        .segment_reservations
        .reserve(segment_id, pin_id)?;
    // The reservation already blocks pruning, so this check cannot go stale.
    let verified = read_segment_metadata_path(metadata_path).and_then(|segment| {
        std::fs::metadata(&segment.path)
            .map(|_| ())
            .map_err(|error| format!("Rewind segment media unavailable: {error}"))
    });
    if verified.is_err() {
        runtime
            .lock()
            .map_err(|error| error.to_string())?
            .segment_reservations
            .release(segment_id, pin_id);
    }
    verified
}

fn delete_unless_reserved<T>(
    runtime: &Mutex<ScreenMemoryRuntime>,
    segment_id: &str,
    delete: impl FnOnce() -> Result<T, String>,
) -> Result<bool, String> {
    let claimed = runtime
        .lock()
        .map_err(|error| error.to_string())?
        .segment_reservations
        .claim_for_deletion(segment_id);
    if !claimed {
        return Ok(false);
    }
    let deleted = delete();
    runtime
        .lock()
        .map_err(|error| error.to_string())?
        .segment_reservations
        .finish_deletion(segment_id);
    deleted.map(|_| true)
}

fn query_screen_memory(
    app: &AppHandle,
    query: Option<String>,
    minutes: u64,
    limit: usize,
) -> Result<ScreenMemoryQueryResult, String> {
    let minutes = minutes.clamp(1, 24 * 30 * 60);
    let limit = limit.clamp(1, 500);
    let cutoff = Utc::now() - ChronoDuration::minutes(minutes as i64);
    let query = query
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());
    let query_lc = query.as_ref().map(|value| value.to_lowercase());
    let events = recent_events(app, cutoff, query_lc.as_deref(), limit)?;
    let mut segments = recent_segments(app, None)?
        .into_iter()
        .filter(|segment| {
            DateTime::parse_from_rfc3339(&segment.ended_at)
                .map(|value| value.with_timezone(&Utc) >= cutoff)
                .unwrap_or(true)
        })
        .filter(|segment| {
            let Some(query) = query_lc.as_ref() else {
                return true;
            };
            segment.id.to_lowercase().contains(query)
                || segment.file_name.to_lowercase().contains(query)
                || segment
                    .path
                    .to_string_lossy()
                    .to_lowercase()
                    .contains(query)
        })
        .collect::<Vec<_>>();
    segments.truncate(limit);
    Ok(ScreenMemoryQueryResult {
        query,
        minutes,
        events,
        segments,
    })
}

fn recent_events(
    app: &AppHandle,
    cutoff: DateTime<Utc>,
    query: Option<&str>,
    limit: usize,
) -> Result<Vec<ScreenMemoryEvent>, String> {
    let path = screen_memory_events_path(app)?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let file = File::open(&path).map_err(|e| format!("screen memory events open failed: {e}"))?;
    let reader = BufReader::new(file);
    let mut events = Vec::new();
    for line in reader.lines().map_while(Result::ok) {
        let Ok(event) = serde_json::from_str::<ScreenMemoryEvent>(&line) else {
            continue;
        };
        let captured_at = DateTime::parse_from_rfc3339(&event.captured_at)
            .map(|value| value.with_timezone(&Utc))
            .ok();
        if captured_at.map(|value| value < cutoff).unwrap_or(false) {
            continue;
        }
        if let Some(query) = query {
            let haystack = format!(
                "{} {} {}",
                event.app_name.as_deref().unwrap_or(""),
                event.window_title.as_deref().unwrap_or(""),
                event.bundle_id.as_deref().unwrap_or("")
            )
            .to_lowercase();
            if !haystack.contains(query) {
                continue;
            }
        }
        events.push(event);
    }
    events.sort_by(|a, b| b.captured_at.cmp(&a.captured_at));
    events.truncate(limit);
    Ok(events)
}

fn export_recent(app: &AppHandle, minutes: u64) -> Result<ScreenMemoryExportResult, String> {
    let minutes = minutes.clamp(1, 5);

    let folder = app
        .path()
        .video_dir()
        .map_err(|e| format!("videos directory unavailable: {e}"))?
        .join("Clips")
        .join("Screen Memory")
        .join(Utc::now().format("%Y-%m-%d-%H%M%S").to_string());
    std::fs::create_dir_all(&folder)
        .map_err(|e| format!("screen memory export folder unavailable: {e}"))?;
    let file_name = format!("previous-{minutes}-minutes.mp4");
    let destination = folder.join(&file_name);
    let artifact = match crate::rewind_clip::materialize_recent_exact(
        app,
        Duration::from_secs(minutes * 60),
        destination.clone(),
    ) {
        Ok(artifact) => artifact,
        Err(error) => {
            let _ = std::fs::remove_dir(&folder);
            return Err(error);
        }
    };
    let bytes = std::fs::metadata(&artifact.path)
        .map_err(|e| format!("screen memory export metadata failed: {e}"))?
        .len();
    let files = vec![ScreenMemoryExportFile {
        path: artifact.path.to_string_lossy().to_string(),
        file_name,
        bytes,
        mime_type: artifact.mime_type.to_string(),
    }];

    Ok(ScreenMemoryExportResult {
        folder_path: folder.to_string_lossy().to_string(),
        files,
    })
}

pub fn spawn_retention_sweeper(app: AppHandle) {
    std::thread::spawn(move || loop {
        if let Err(err) = sweep_expired_history(&app) {
            eprintln!("[clips-tray] Rewind retention sweep failed: {err}");
        }
        std::thread::sleep(RETENTION_SWEEP_INTERVAL);
    });
}

fn sweep_expired_history(app: &AppHandle) -> Result<(), String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app data directory unavailable: {e}"))?;
    if !holds_history(&data_dir.join(SCREEN_MEMORY_DIR))? {
        return Ok(());
    }
    let state = app.state::<ScreenMemoryState>();
    let _transition = state.transition.lock().map_err(|error| error.to_string())?;
    let config = normalize_screen_memory_config(crate::config::feature_config(app).screen_memory);
    if let Err(error) = finalize_expired_suspended_segment(app, &config) {
        record_error(app, error);
    }
    // A running producer prunes on every segment rotation.
    let capturing = state
        .inner
        .lock()
        .map_err(|error| error.to_string())?
        .active
        .is_some();
    if capturing {
        return Ok(());
    }
    prune_segments(app, &config)
}

// A segment held for another capture consumer has no metadata for pruning to act on, so it
// must finalize once it ages out. Pruning then removes it unless a Rewind-derived clip reserved
// it while finalizing. If finalizing fails, its files are no longer in flight and age out as
// orphans.
fn finalize_expired_suspended_segment(
    app: &AppHandle,
    config: &ScreenMemoryConfig,
) -> Result<(), String> {
    let cutoff = retention_cutoff(config);
    let state = app.state::<ScreenMemoryState>();
    let expired = {
        let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
        let is_expired = runtime
            .suspended_active
            .as_ref()
            .map(|suspended| suspended_segment_expired(&suspended.ended_at_iso, cutoff))
            .transpose()?
            .unwrap_or(false);
        if is_expired {
            runtime.suspended_active.take()
        } else {
            None
        }
    };
    match expired {
        Some(suspended) => finalize_suspended_segment(app, suspended),
        None => Ok(()),
    }
}

fn suspended_segment_expired(ended_at_iso: &str, cutoff: DateTime<Utc>) -> Result<bool, String> {
    let ended_at = DateTime::parse_from_rfc3339(ended_at_iso)
        .map_err(|error| format!("held Rewind segment has an unreadable end time: {error}"))?;
    Ok(ended_at.with_timezone(&Utc) < cutoff)
}

fn retention_cutoff(config: &ScreenMemoryConfig) -> DateTime<Utc> {
    Utc::now() - ChronoDuration::hours(config.retention_hours as i64)
}

fn prune_segments(app: &AppHandle, config: &ScreenMemoryConfig) -> Result<(), String> {
    let segments = recent_segments(app, None)?;
    let cutoff = retention_cutoff(config);
    let mut kept_bytes = 0_u64;
    let mut live_segment_ids = in_flight_segment_ids(app)?;
    let state = app.state::<ScreenMemoryState>();
    for segment in segments {
        let ended_at = DateTime::parse_from_rfc3339(&segment.ended_at)
            .map(|value| value.with_timezone(&Utc))
            .ok();
        let expired = ended_at.map(|value| value < cutoff).unwrap_or(false);
        kept_bytes = kept_bytes.saturating_add(segment.bytes);
        let segment_id = sanitize_segment_id(&segment.id);
        let deleted = (expired || kept_bytes > config.max_bytes)
            && delete_unless_reserved(&state.inner, &segment_id, || {
                delete_segment(app, &segment.id)
            })?;
        if !deleted {
            live_segment_ids.insert(segment_id);
        }
    }
    remove_orphaned_segment_files(
        &state.inner,
        &screen_memory_dir(app)?,
        cutoff.into(),
        &live_segment_ids,
    )?;
    prune_events(app, cutoff)?;
    refresh_rewind_chapters(app)?;
    Ok(())
}

fn in_flight_segment_ids(app: &AppHandle) -> Result<BTreeSet<String>, String> {
    let state = app.state::<ScreenMemoryState>();
    let runtime = state.inner.lock().map_err(|error| error.to_string())?;
    Ok(runtime
        .active
        .iter()
        .chain(
            runtime
                .suspended_active
                .iter()
                .map(|suspended| &suspended.active),
        )
        .map(|active| sanitize_segment_id(&active.id))
        .collect())
}

// Files whose metadata is missing or unreadable (a segment cut off by a quit or crash, or one
// written by an older build) are invisible to the metadata pass, so they age out by their
// last write. Only segment files match: the event log, chapters, egress log and agent
// handoffs keep their own lifecycles.
fn remove_orphaned_segment_files(
    runtime: &Mutex<ScreenMemoryRuntime>,
    dir: &Path,
    cutoff: std::time::SystemTime,
    live_segment_ids: &BTreeSet<String>,
) -> Result<(), String> {
    for entry in
        std::fs::read_dir(dir).map_err(|e| format!("screen memory directory read failed: {e}"))?
    {
        let entry =
            entry.map_err(|error| format!("screen memory directory entry failed: {error}"))?;
        let file_name = entry.file_name();
        let Some(file_name) = file_name.to_str() else {
            continue;
        };
        let segment_id = file_name.split('.').next().unwrap_or(file_name);
        if !segment_id.starts_with("segment-") || live_segment_ids.contains(segment_id) {
            continue;
        }
        if last_written_before(entry.metadata(), cutoff)? {
            delete_unless_reserved(runtime, segment_id, || remove_file_if_exists(&entry.path()))?;
        }
    }
    Ok(())
}

fn holds_history(dir: &Path) -> Result<bool, String> {
    let entries = match std::fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(false),
        Err(err) => return Err(format!("screen memory directory read failed: {err}")),
    };
    history_entries_present(entries)
}

fn history_entries_present(
    entries: impl IntoIterator<Item = std::io::Result<std::fs::DirEntry>>,
) -> Result<bool, String> {
    let mut has_history = false;
    for entry in entries {
        let entry =
            entry.map_err(|error| format!("screen memory directory entry failed: {error}"))?;
        let file_name = entry.file_name();
        has_history |= file_name == SCREEN_MEMORY_EVENTS_JSONL
            || file_name
                .to_str()
                .is_some_and(|name| name.starts_with("segment-"));
    }
    Ok(has_history)
}

fn last_written_before(
    metadata: std::io::Result<std::fs::Metadata>,
    cutoff: std::time::SystemTime,
) -> Result<bool, String> {
    let metadata = match metadata {
        Ok(metadata) => metadata,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(false),
        Err(error) => return Err(format!("screen memory file metadata failed: {error}")),
    };
    if !metadata.is_file() {
        return Ok(false);
    }
    let modified = metadata
        .modified()
        .map_err(|error| format!("screen memory file modification time unavailable: {error}"))?;
    Ok(modified < cutoff)
}

fn prune_events(app: &AppHandle, cutoff: DateTime<Utc>) -> Result<(), String> {
    let path = screen_memory_events_path(app)?;
    if !path.exists() {
        return Ok(());
    }
    let mut coverage = recent_segments(app, None)?
        .into_iter()
        .filter_map(|segment| {
            Some((
                DateTime::parse_from_rfc3339(&segment.started_at)
                    .ok()?
                    .with_timezone(&Utc),
                DateTime::parse_from_rfc3339(&segment.ended_at)
                    .ok()?
                    .with_timezone(&Utc),
            ))
        })
        .collect::<Vec<_>>();
    let state = app.state::<ScreenMemoryState>();
    {
        let runtime = state.inner.lock().map_err(|error| error.to_string())?;
        coverage.extend(in_flight_event_coverage(
            runtime
                .active
                .as_ref()
                .map(|active| active.started_at_iso.as_str()),
            runtime.suspended_active.as_ref().map(|suspended| {
                (
                    suspended.active.started_at_iso.as_str(),
                    suspended.ended_at_iso.as_str(),
                )
            }),
            Utc::now(),
        )?);
    }
    prune_events_path(&state.event_log, &path, cutoff, &coverage)
}

fn in_flight_event_coverage(
    active_started_at: Option<&str>,
    suspended_range: Option<(&str, &str)>,
    now: DateTime<Utc>,
) -> Result<Vec<(DateTime<Utc>, DateTime<Utc>)>, String> {
    let parse = |value: &str| {
        DateTime::parse_from_rfc3339(value)
            .map(|value| value.with_timezone(&Utc))
            .map_err(|error| format!("screen memory capture time invalid: {error}"))
    };
    let mut coverage = Vec::new();
    if let Some(started_at) = active_started_at {
        coverage.push((parse(started_at)?, now));
    }
    if let Some((started_at, ended_at)) = suspended_range {
        coverage.push((parse(started_at)?, parse(ended_at)?));
    }
    Ok(coverage)
}

fn prune_events_path(
    event_log: &Mutex<()>,
    path: &Path,
    cutoff: DateTime<Utc>,
    coverage: &[(DateTime<Utc>, DateTime<Utc>)],
) -> Result<(), String> {
    let _event_log = event_log.lock().map_err(|error| error.to_string())?;
    let file = match File::open(path) {
        Ok(file) => file,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(format!("screen memory events open failed: {error}")),
    };
    prune_events_from_reader(BufReader::new(file), path, cutoff, coverage)
}

fn prune_events_from_reader(
    mut reader: impl BufRead,
    path: &Path,
    cutoff: DateTime<Utc>,
    coverage: &[(DateTime<Utc>, DateTime<Utc>)],
) -> Result<(), String> {
    let source_modified = std::fs::metadata(path)
        .and_then(|metadata| metadata.modified())
        .map_err(|error| format!("screen memory events modification time unavailable: {error}"))?;
    let mut events = Vec::new();
    let mut malformed = Vec::new();
    loop {
        let mut line = Vec::new();
        let read = reader
            .read_until(b'\n', &mut line)
            .map_err(|error| format!("screen memory events read failed: {error}"))?;
        if read == 0 {
            break;
        }
        match serde_json::from_slice::<ScreenMemoryEvent>(&line) {
            Ok(event) => events.push(event),
            Err(_) => malformed.push(line),
        }
    }
    if !malformed.is_empty() {
        // The segment prefix gives quarantined records the same bounded orphan-file
        // retention as interrupted captures, using the source log's last write time.
        let quarantine = path.with_file_name(format!(
            "segment-events-quarantine-{}-{}.jsonl",
            Utc::now().timestamp_millis(),
            SEGMENT_COUNTER.fetch_add(1, Ordering::Relaxed),
        ));
        let mut file = File::options()
            .write(true)
            .create_new(true)
            .open(&quarantine)
            .map_err(|error| format!("screen memory event quarantine failed: {error}"))?;
        for line in &malformed {
            file.write_all(line)
                .map_err(|error| format!("screen memory event quarantine write failed: {error}"))?;
        }
        file.set_modified(source_modified)
            .map_err(|error| format!("screen memory event quarantine timestamp failed: {error}"))?;
        file.sync_all()
            .map_err(|error| format!("screen memory event quarantine sync failed: {error}"))?;
        eprintln!(
            "[clips-tray] quarantined {} malformed Screen Memory events in {}",
            malformed.len(),
            quarantine.display(),
        );
    }
    let retained = retain_events_with_media_coverage(events, cutoff, coverage);
    let temporary_path = path.with_extension("jsonl.tmp");
    let mut file = File::create(&temporary_path)
        .map_err(|e| format!("screen memory events rewrite failed: {e}"))?;
    for event in retained {
        serde_json::to_writer(&mut file, &event)
            .map_err(|e| format!("screen memory event encode failed: {e}"))?;
        file.write_all(b"\n")
            .map_err(|e| format!("screen memory event write failed: {e}"))?;
    }
    std::fs::rename(&temporary_path, &path)
        .map_err(|e| format!("screen memory events replace failed: {e}"))
}

fn retain_events_since(
    events: Vec<ScreenMemoryEvent>,
    cutoff: DateTime<Utc>,
) -> Vec<ScreenMemoryEvent> {
    events
        .into_iter()
        .filter(|event| {
            DateTime::parse_from_rfc3339(&event.captured_at)
                .map(|captured_at| captured_at.with_timezone(&Utc) >= cutoff)
                .unwrap_or(false)
        })
        .collect()
}

fn retain_events_with_media_coverage(
    events: Vec<ScreenMemoryEvent>,
    cutoff: DateTime<Utc>,
    coverage: &[(DateTime<Utc>, DateTime<Utc>)],
) -> Vec<ScreenMemoryEvent> {
    retain_events_since(events, cutoff)
        .into_iter()
        .filter(|event| {
            if event.source == "coverage-gap" {
                return true;
            }
            let Ok(captured_at) = DateTime::parse_from_rfc3339(&event.captured_at) else {
                return false;
            };
            let captured_at = captured_at.with_timezone(&Utc);
            coverage.iter().any(|(started_at, ended_at)| {
                captured_at >= *started_at && captured_at <= *ended_at
            })
        })
        .collect()
}

fn delete_segment(app: &AppHandle, segment_id: &str) -> Result<ScreenMemoryDeleteResult, String> {
    let state = app.try_state::<ScreenMemoryState>();
    if let Some(state) = state.as_ref() {
        if let Ok(mut runtime) = state.inner.lock() {
            runtime.ocr_queue.retain(|job| job.segment.id != segment_id);
            runtime.ocr_cancelled_segments.insert(segment_id.to_owned());
            runtime
                .transcript_queue
                .retain(|job| job.segment.id != segment_id);
            runtime
                .transcript_cancelled_segments
                .insert(segment_id.to_owned());
        }
    }
    let _indexing = state
        .as_ref()
        .map(|state| state.indexing.lock().map_err(|error| error.to_string()))
        .transpose()?;
    let metadata_path = segment_metadata_path(app, segment_id)?;
    let segment = read_segment_metadata_path(&metadata_path).ok();
    let mut deleted_segments = 0_usize;
    let mut deleted_bytes = 0_u64;
    if let Some(segment) = segment {
        deleted_bytes = segment.bytes;
        remove_file_if_exists(&segment.path)?;
        if let Some(path) = segment.system_audio_path.as_ref() {
            remove_file_if_exists(path)?;
        }
        if let Some(path) = segment.microphone_path.as_ref() {
            remove_file_if_exists(path)?;
        }
        deleted_segments = 1;
    }
    remove_file_if_exists(&metadata_path)?;
    remove_file_if_exists(&segment_ocr_rows_path(app, segment_id)?)?;
    remove_file_if_exists(&segment_ocr_status_path(app, segment_id)?)?;
    remove_transcript_sidecars(&screen_memory_dir(app)?, segment_id)?;
    refresh_rewind_chapters(app)?;
    crate::rewind_clip::clear_preview_artifacts(app)?;
    if let Some(state) = state.as_ref() {
        if let Ok(mut runtime) = state.inner.lock() {
            forget_cancellations(&mut runtime, |id| id == segment_id);
        }
    }
    Ok(ScreenMemoryDeleteResult {
        deleted_segments,
        deleted_bytes,
    })
}

fn delete_all_segments(app: &AppHandle) -> Result<ScreenMemoryDeleteResult, String> {
    let state = app.try_state::<ScreenMemoryState>();
    let _history_clear = state
        .as_ref()
        .map(|state| state.history_clear.begin_clear())
        .transpose()?;
    if let Some(state) = state.as_ref() {
        let mut runtime = state.inner.lock().map_err(|error| error.to_string())?;
        let queued_ocr: Vec<_> = runtime
            .ocr_queue
            .iter()
            .map(|job| job.segment.id.clone())
            .collect();
        let queued_transcripts: Vec<_> = runtime
            .transcript_queue
            .iter()
            .map(|job| job.segment.id.clone())
            .collect();
        runtime.ocr_cancelled_segments.extend(queued_ocr);
        runtime
            .transcript_cancelled_segments
            .extend(queued_transcripts);
        if let Some(segment_id) = runtime.ocr_active_segment.clone() {
            runtime.ocr_cancelled_segments.insert(segment_id);
        }
        if let Some(segment_id) = runtime.transcript_active_segment.clone() {
            runtime.transcript_cancelled_segments.insert(segment_id);
        }
        runtime.ocr_queue.clear();
        runtime.transcript_queue.clear();
    }
    let _indexing = state
        .as_ref()
        .map(|state| state.indexing.lock().map_err(|error| error.to_string()))
        .transpose()?;
    let dir = screen_memory_dir(app)?;
    let mut deleted_segments = 0_usize;
    let mut deleted_bytes = 0_u64;
    for segment in recent_segments(app, None)? {
        deleted_bytes = deleted_bytes.saturating_add(segment.bytes);
        remove_file_if_exists(&segment.path)?;
        if let Some(path) = segment.system_audio_path.as_ref() {
            remove_file_if_exists(path)?;
        }
        if let Some(path) = segment.microphone_path.as_ref() {
            remove_file_if_exists(path)?;
        }
        remove_file_if_exists(&segment_metadata_path(app, &segment.id)?)?;
        deleted_segments += 1;
    }
    clear_history_files(
        &dir,
        state.as_ref().map(|state| &state.chapters),
        state.as_ref().map(|state| &state.event_log),
    )?;
    crate::rewind_clip::clear_preview_artifacts(app)?;
    if let Some(state) = state.as_ref() {
        if let Ok(mut runtime) = state.inner.lock() {
            forget_cancellations(&mut runtime, |_| true);
        }
    }
    Ok(ScreenMemoryDeleteResult {
        deleted_segments,
        deleted_bytes,
    })
}

// The caller holds `indexing`, so an active job has not started: its worker is waiting on that
// lock and clears the mark when the job retires. Without the mark, that job would recreate
// sidecars for the segment that was just deleted.
fn forget_cancellations(runtime: &mut ScreenMemoryRuntime, deleted: impl Fn(&str) -> bool) {
    let ocr_active = runtime.ocr_active_segment.as_deref();
    runtime
        .ocr_cancelled_segments
        .retain(|id| !deleted(id) || ocr_active == Some(id.as_str()));
    let transcript_active = runtime.transcript_active_segment.as_deref();
    runtime
        .transcript_cancelled_segments
        .retain(|id| !deleted(id) || transcript_active == Some(id.as_str()));
}

fn clear_history_files(
    dir: &Path,
    chapters: Option<&Mutex<()>>,
    event_log: Option<&Mutex<()>>,
) -> Result<(), String> {
    let _chapters = chapters
        .map(|chapters| chapters.lock().map_err(|error| error.to_string()))
        .transpose()?;
    let _event_log = event_log
        .map(|event_log| event_log.lock().map_err(|error| error.to_string()))
        .transpose()?;
    let _egress_log = crate::rewind_egress::lock_log()?;
    for entry in std::fs::read_dir(dir)
        .map_err(|error| format!("screen memory directory read failed: {error}"))?
    {
        let entry =
            entry.map_err(|error| format!("screen memory directory entry failed: {error}"))?;
        let path = entry.path();
        let file_type = entry
            .file_type()
            .map_err(|error| format!("screen memory entry type unavailable: {error}"))?;
        if !file_type.is_dir() {
            remove_file_if_exists(&path)?;
        }
    }
    Ok(())
}

fn remove_file_if_exists(path: &Path) -> Result<(), String> {
    match std::fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(err) => Err(format!("remove {} failed: {err}", path.display())),
    }
}

fn record_error(app: &AppHandle, error: String) {
    eprintln!("[clips-tray] Screen Memory error: {error}");
    if let Some(state) = app.try_state::<ScreenMemoryState>() {
        if let Ok(mut guard) = state.inner.lock() {
            guard.last_error = Some(error);
        }
    }
    let _ = app.emit(SCREEN_MEMORY_EVENT, ());
}

fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn passive_profile_transition_waits_for_sole_passive_capture() {
        use native_screen::NativeCaptureProfile;
        let ordinary = NativeCaptureProfile::rewind(false);
        let passive = NativeCaptureProfile::rewind(true);
        for (current, desired) in [(ordinary, passive), (passive, ordinary)] {
            assert!(capture_profile_transition_decision(
                current,
                desired,
                || false,
                || false
            ));
            assert!(!capture_profile_transition_decision(
                current,
                desired,
                || false,
                || true
            ));
        }
        // A producer already at the flag's profile is never replaced, and
        // neither check runs.
        for profile in [passive, ordinary] {
            assert!(!capture_profile_transition_decision(
                profile,
                profile,
                || panic!("no demand check without a profile change"),
                || panic!("no Clip check without a profile change")
            ));
        }
    }

    #[test]
    fn held_cadence_demand_defers_the_transition_even_when_no_clip_slot_shows() {
        use native_screen::NativeCaptureProfile;
        let ordinary = NativeCaptureProfile::rewind(false);
        let passive = NativeCaptureProfile::rewind(true);
        for (current, desired) in [(ordinary, passive), (passive, ordinary)] {
            assert!(!capture_profile_transition_decision(
                current,
                desired,
                || true,
                || false
            ));
            assert!(!capture_profile_transition_decision(
                current,
                desired,
                || true,
                || true
            ));
        }
    }

    #[test]
    fn a_producer_started_while_a_clip_is_attached_uses_the_ordinary_profile() {
        use native_screen::NativeCaptureProfile;
        let ordinary = NativeCaptureProfile::rewind(false);
        let passive = NativeCaptureProfile::rewind(true);
        assert_eq!(
            starting_capture_profile_decision(passive, || true),
            ordinary
        );
        assert_eq!(
            starting_capture_profile_decision(passive, || false),
            passive
        );
        assert_eq!(
            starting_capture_profile_decision(ordinary, || panic!("flag off needs no Clip check")),
            ordinary
        );
    }

    #[test]
    fn screen_memory_start_reports_a_failed_capture_start() {
        let mut status = ScreenMemoryStatus {
            available: true,
            state: ScreenMemoryRuntimeState::Idle,
            config: ScreenMemoryConfig {
                enabled: true,
                paused: false,
                ..ScreenMemoryConfig::default()
            },
            storage_dir: PathBuf::from("/tmp/screen-memory"),
            active_segment: None,
            recent_segments: Vec::new(),
            last_error: Some("Screen capture permission is required.".into()),
            exclusion_active: false,
            coverage: String::new(),
        };

        assert_eq!(
            screen_memory_start_error(&status, false).as_deref(),
            Some("Screen capture permission is required.")
        );
        assert_eq!(screen_memory_start_error(&status, true), None);

        status.last_error = None;
        assert_eq!(
            screen_memory_start_error(&status, false).as_deref(),
            Some("Rewind did not start recording.")
        );

        status.exclusion_active = true;
        assert_eq!(screen_memory_start_error(&status, false), None);
    }

    #[test]
    fn failed_screen_memory_start_restores_only_enabled_and_paused_config() {
        let previous = ScreenMemoryConfig {
            enabled: false,
            paused: false,
            ..ScreenMemoryConfig::default()
        };
        let mut current = ScreenMemoryConfig {
            enabled: true,
            paused: false,
            retention_hours: 6,
            ..ScreenMemoryConfig::default()
        };

        restore_screen_memory_start_config(&mut current, &previous);

        assert!(!current.enabled);
        assert!(!current.paused);
        assert_eq!(current.retention_hours, 6);
    }

    #[test]
    fn codex_agent_connection_replaces_only_its_own_mcp_footprint() {
        let existing = r#"model = "gpt-5.6"

[mcp_servers."clips-screen-memory"]
command = "old"
args = ["old"]

[mcp_servers."clips-screen-memory".env]
OLD = "value"

[mcp_servers.other]
command = "keep"
"#;
        let block = codex_screen_memory_block(Path::new("/tmp/Clips Alpha/screen-memory"));
        let next = replace_codex_screen_memory_block(existing, &block);
        assert_eq!(next.matches("clips-screen-memory").count(), 1);
        assert!(!next.contains("OLD"));
        assert!(next.contains("[mcp_servers.other]"));
        assert!(next.contains("/tmp/Clips Alpha/screen-memory"));
        assert!(next.contains("@agent-native/core@latest"));
    }

    #[test]
    fn codex_agent_connection_appends_to_an_existing_config() {
        let block = codex_screen_memory_block(Path::new("/tmp/screen-memory"));
        let next = replace_codex_screen_memory_block("model = \"gpt-5.6\"\n", &block);
        assert!(next.starts_with("model = \"gpt-5.6\""));
        assert!(next.contains("command = \"npx\""));
        assert!(next.contains("mcp\", \"screen-memory"));
    }

    fn event(captured_at: &str) -> ScreenMemoryEvent {
        ScreenMemoryEvent {
            captured_at: captured_at.to_string(),
            app_name: Some("Example".to_string()),
            window_title: Some("Example window".to_string()),
            bundle_id: Some("example.app".to_string()),
            source: "test".to_string(),
            coverage_gap_reason: None,
            accessibility: None,
        }
    }

    fn segment(id: &str) -> ScreenMemorySegmentMetadata {
        ScreenMemorySegmentMetadata {
            id: id.into(),
            path: PathBuf::from(format!("{id}.mp4")),
            file_name: format!("{id}.mp4"),
            mime_type: "video/mp4".into(),
            started_at: "2026-07-19T10:00:00Z".into(),
            ended_at: "2026-07-19T10:00:01Z".into(),
            duration_ms: 1_000,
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
            graph_started_elapsed_ms: 0,
            graph_ended_elapsed_ms: 1_000,
        }
    }

    #[test]
    fn derivative_dequeue_marks_the_job_active_in_the_same_runtime_mutation() {
        let mut runtime = ScreenMemoryRuntime {
            ocr_worker_running: true,
            transcript_worker_running: true,
            ..ScreenMemoryRuntime::default()
        };
        runtime.ocr_queue.push_back(ScreenMemoryOcrJob {
            segment: segment("ocr"),
            sample_interval_seconds: 10,
        });
        runtime
            .transcript_queue
            .push_back(ScreenMemoryTranscriptJob {
                segment: segment("transcript"),
                not_before: None,
            });

        assert_eq!(take_next_ocr_job(&mut runtime).unwrap().segment.id, "ocr");
        assert_eq!(runtime.ocr_active_segment.as_deref(), Some("ocr"));
        assert_eq!(
            due_transcript(take_next_transcript_job(&mut runtime, Instant::now())),
            "transcript"
        );
        assert_eq!(
            runtime.transcript_active_segment.as_deref(),
            Some("transcript")
        );
    }

    fn due_transcript(next: NextTranscriptJob) -> String {
        match next {
            NextTranscriptJob::Due(job) => job.segment.id,
            NextTranscriptJob::WaitUntil(_) => panic!("expected a due job, every job is deferred"),
            NextTranscriptJob::Idle => panic!("expected a due job, the queue is empty"),
        }
    }

    #[test]
    fn a_deferred_transcript_does_not_hold_up_the_jobs_behind_it() {
        let dir = std::env::temp_dir().join(format!(
            "clips-screen-memory-deferred-{}",
            std::process::id()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let on_disk = |id: &str| {
            let mut segment = segment(id);
            segment.path = dir.join(format!("{id}.mp4"));
            std::fs::write(&segment.path, b"mp4").unwrap();
            ScreenMemoryTranscriptJob {
                segment,
                not_before: None,
            }
        };
        let mut runtime = ScreenMemoryRuntime {
            transcript_worker_running: true,
            ..ScreenMemoryRuntime::default()
        };
        runtime.transcript_queue.push_back(on_disk("waiting"));
        runtime.transcript_queue.push_back(on_disk("newer"));
        let now = Instant::now();
        let retry_at = now + TRANSCRIPT_RETRY_AFTER;

        let NextTranscriptJob::Due(deferred) = take_next_transcript_job(&mut runtime, now) else {
            panic!("the first job is due");
        };
        requeue_deferred_transcript(&mut runtime, deferred, retry_at);
        assert_eq!(runtime.transcript_active_segment, None);
        assert_eq!(
            due_transcript(take_next_transcript_job(&mut runtime, now)),
            "newer"
        );
        runtime.transcript_active_segment = None;

        assert!(matches!(
            take_next_transcript_job(&mut runtime, now),
            NextTranscriptJob::WaitUntil(at) if at == retry_at
        ));
        assert!(runtime.transcript_worker_running);
        assert_eq!(
            due_transcript(take_next_transcript_job(&mut runtime, retry_at)),
            "waiting"
        );

        let deleted = on_disk("deleted");
        runtime.transcript_active_segment = Some("deleted".to_owned());
        runtime
            .transcript_cancelled_segments
            .insert("deleted".to_owned());
        requeue_deferred_transcript(&mut runtime, deleted, retry_at);
        assert!(runtime.transcript_cancelled_segments.is_empty());

        let gone = on_disk("gone");
        std::fs::remove_file(&gone.segment.path).unwrap();
        requeue_deferred_transcript(&mut runtime, gone, retry_at);
        assert!(runtime.transcript_queue.is_empty());
        assert_eq!(runtime.transcript_active_segment, None);
        assert!(matches!(
            take_next_transcript_job(&mut runtime, retry_at),
            NextTranscriptJob::Idle
        ));
        assert!(!runtime.transcript_worker_running);
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn a_new_transcript_job_wakes_a_worker_waiting_out_a_deferred_one() {
        let state = Arc::new(ScreenMemoryState::default());
        {
            let mut runtime = state.inner.lock().unwrap();
            runtime.transcript_worker_running = true;
            runtime
                .transcript_queue
                .push_back(ScreenMemoryTranscriptJob {
                    segment: segment("deferred"),
                    not_before: Some(Instant::now() + TRANSCRIPT_RETRY_AFTER),
                });
        }
        let (taken, receive) = std::sync::mpsc::channel();
        let worker_state = state.clone();
        std::thread::spawn(move || {
            let job = wait_for_due_transcript_job(&worker_state);
            let _ = taken.send(job.map(|job| job.segment.id));
        });

        std::thread::sleep(Duration::from_millis(50));
        assert!(!queue_transcript_job(&state, segment("fresh")));
        assert_eq!(
            receive.recv_timeout(Duration::from_secs(5)).unwrap(),
            Some("fresh".to_owned())
        );
    }

    fn runtime_with_a_job_waiting_to_run() -> ScreenMemoryRuntime {
        let cancelled = BTreeSet::from(["waiting".to_string(), "dequeued-earlier".to_string()]);
        ScreenMemoryRuntime {
            ocr_active_segment: Some("waiting".to_string()),
            ocr_cancelled_segments: cancelled.clone(),
            transcript_active_segment: Some("waiting".to_string()),
            transcript_cancelled_segments: cancelled,
            ..ScreenMemoryRuntime::default()
        }
    }

    #[test]
    fn clearing_history_keeps_the_cancellation_of_a_job_waiting_to_run() {
        let mut runtime = runtime_with_a_job_waiting_to_run();

        forget_cancellations(&mut runtime, |_| true);

        let waiting = BTreeSet::from(["waiting".to_string()]);
        assert_eq!(runtime.ocr_cancelled_segments, waiting);
        assert_eq!(runtime.transcript_cancelled_segments, waiting);
    }

    #[test]
    fn deleting_a_segment_keeps_its_cancellation_while_its_job_waits_to_run() {
        let mut runtime = runtime_with_a_job_waiting_to_run();

        forget_cancellations(&mut runtime, |id| id == "waiting");
        assert!(runtime.ocr_cancelled_segments.contains("waiting"));
        assert!(runtime.transcript_cancelled_segments.contains("waiting"));

        forget_cancellations(&mut runtime, |id| id == "dequeued-earlier");
        assert!(!runtime.ocr_cancelled_segments.contains("dequeued-earlier"));
        assert!(!runtime
            .transcript_cancelled_segments
            .contains("dequeued-earlier"));
    }

    #[test]
    fn normalizes_bounds_and_excluded_bundle_ids() {
        let config = normalize_screen_memory_config(ScreenMemoryConfig {
            retention_hours: 100,
            max_bytes: 1,
            segment_seconds: 1,
            sample_interval_seconds: 100,
            excluded_bundle_ids: vec![
                " COM.Example.Secret ".to_string(),
                "com.example.secret".to_string(),
                " ".to_string(),
            ],
            ..ScreenMemoryConfig::default()
        });

        assert_eq!(config.retention_hours, MAX_RETENTION_HOURS);
        assert_eq!(config.max_bytes, MIN_MAX_BYTES);
        assert_eq!(config.segment_seconds, MIN_SEGMENT_SECONDS);
        assert_eq!(config.sample_interval_seconds, MIN_SEGMENT_SECONDS);
        assert_eq!(config.excluded_bundle_ids, vec!["com.example.secret"]);
    }

    #[test]
    fn excludes_bundle_ids_without_retaining_context() {
        let config = ScreenMemoryConfig::default();
        assert_eq!(
            event_exclusion_reason(&config, Some("COM.1PASSWORD.1PASSWORD"), Some("vault")),
            Some("excluded-bundle-id")
        );
        assert_eq!(
            event_exclusion_reason(
                &config,
                Some("com.example.browser"),
                Some("Search - Incognito")
            ),
            None
        );
        let private_window_config = ScreenMemoryConfig {
            exclude_private_windows: true,
            ..ScreenMemoryConfig::default()
        };
        assert_eq!(
            event_exclusion_reason(
                &private_window_config,
                Some("com.example.browser"),
                Some("Search - Incognito")
            ),
            Some("excluded-private-window")
        );
        let gap = coverage_gap_event("privacy-exclusion");
        assert_eq!(gap.source, "coverage-gap");
        assert_eq!(
            gap.coverage_gap_reason.as_deref(),
            Some("privacy-exclusion")
        );
        assert!(gap.app_name.is_none() && gap.window_title.is_none() && gap.bundle_id.is_none());
        assert!(gap.accessibility.is_none());
    }

    #[test]
    fn old_event_jsonl_lines_parse_without_accessibility() {
        let event: ScreenMemoryEvent = serde_json::from_str(
            r#"{"capturedAt":"2026-07-18T12:00:00Z","appName":"Mail","windowTitle":"Inbox","bundleId":"com.apple.mail","source":"core-graphics"}"#,
        )
        .expect("old event line remains readable");
        assert_eq!(event.app_name.as_deref(), Some("Mail"));
        assert!(event.coverage_gap_reason.is_none());
        assert!(event.accessibility.is_none());
    }

    #[test]
    fn recognized_exclusion_transitions_suspend_stay_suspended_and_resume() {
        assert_eq!(
            exclusion_transition(false, false),
            ExclusionTransition::KeepCapturing
        );
        assert_eq!(
            exclusion_transition(false, true),
            ExclusionTransition::Suspend
        );
        assert_eq!(
            exclusion_transition(true, true),
            ExclusionTransition::StaySuspended
        );
        assert_eq!(
            exclusion_transition(true, false),
            ExclusionTransition::Resume
        );
    }

    #[test]
    fn exclusion_resume_requires_one_stopped_producer_and_safe_live_config() {
        assert!(exclusion_resume_allowed(
            true, false, false, false, true, false
        ));
        assert!(!exclusion_resume_allowed(
            true, false, false, false, true, true
        ));
        assert!(!exclusion_resume_allowed(
            true, false, false, true, true, false
        ));
        assert!(!exclusion_resume_allowed(
            true, true, false, false, true, false
        ));
        assert!(!exclusion_resume_allowed(
            true, false, true, false, true, false
        ));
    }

    #[test]
    fn exclusion_gap_covers_discarded_segment_start_and_every_effective_source() {
        let started_at = Instant::now() - Duration::from_secs(7);
        let gap = active_exclusion_gap(started_at, RewindCaptureMode::VisualsAudio);
        assert_eq!(gap.started_at, started_at);
        assert_eq!(
            gap.sources,
            vec![
                CaptureSource::Screen,
                CaptureSource::SystemAudio,
                CaptureSource::Microphone
            ]
        );
    }

    #[test]
    fn failed_visuals_audio_downgrade_stops_the_active_segment() {
        assert_eq!(
            failed_mode_change_recovery(
                RewindCaptureMode::VisualsAudio,
                RewindCaptureMode::Visuals,
            ),
            FailedModeChangeRecovery::StopActive
        );
        assert_eq!(
            failed_mode_change_recovery(
                RewindCaptureMode::Visuals,
                RewindCaptureMode::VisualsAudio,
            ),
            FailedModeChangeRecovery::KeepActive
        );
    }

    #[test]
    fn capture_mode_change_does_not_start_during_an_exclusion() {
        assert!(capture_mode_change_start_allowed(
            false, false, 0, 0, 0, false
        ));
        assert!(!capture_mode_change_start_allowed(
            true, false, 0, 0, 0, false
        ));
        assert!(!capture_mode_change_start_allowed(
            false, true, 0, 0, 0, false
        ));
        assert!(!capture_mode_change_start_allowed(
            true, true, 0, 0, 0, false
        ));
        assert!(!capture_mode_change_start_allowed(
            false, false, 0, 2, 0, false
        ));
        assert!(!capture_mode_change_start_allowed(
            false, false, 2, 2, 2, true
        ));

        let state = ScreenMemoryState::default();
        let expected_generation =
            capture_start_generation(state.capture_start_gate.load(Ordering::SeqCst));
        mark_exclusion_observed(&state);
        let start_called = std::cell::Cell::new(false);
        assert!(
            start_capture_mode_change_if_allowed(true, expected_generation, &state, || {
                start_called.set(true)
            },)
            .is_none()
        );
        assert!(!start_called.get());
    }

    #[test]
    fn capture_mode_change_reservation_detects_exclusion_during_startup() {
        let state = ScreenMemoryState::default();
        let expected_generation =
            capture_start_generation(state.capture_start_gate.load(Ordering::SeqCst));
        let (started, reservation) =
            start_capture_mode_change_if_allowed(true, expected_generation, &state, || true)
                .unwrap();
        assert!(started);

        let generation = mark_exclusion_observed(&state);
        assert!(reservation.exclusion_observed_since_reservation(&state));
        mark_exclusion_applied(&state, generation);
        drop(reservation);

        let gate = state.capture_start_gate.load(Ordering::SeqCst);
        assert_eq!(capture_start_generation(gate), generation);
        assert!(!exclusion_markers_in_flight(gate));
    }

    #[test]
    fn later_applied_marker_does_not_hide_an_earlier_marker_still_in_flight() {
        let state = ScreenMemoryState::default();
        let first_generation = mark_exclusion_observed(&state);
        let latest_generation = mark_exclusion_observed(&state);
        mark_exclusion_applied(&state, latest_generation);

        assert_eq!(
            state.exclusion_applied_generation.load(Ordering::SeqCst),
            latest_generation
        );
        assert!(exclusion_markers_in_flight(
            state.capture_start_gate.load(Ordering::SeqCst)
        ));
        assert!(
            start_capture_mode_change_if_allowed(true, latest_generation, &state, || ()).is_none()
        );

        mark_exclusion_applied(&state, first_generation);
        assert!(
            start_capture_mode_change_if_allowed(true, latest_generation, &state, || ()).is_some()
        );
    }

    #[test]
    fn exclusion_gap_keeps_earlier_start_and_union_of_discarded_sources() {
        let earlier_start = Instant::now() - Duration::from_secs(10);
        let active_start = earlier_start + Duration::from_secs(5);
        let mut runtime = ScreenMemoryRuntime {
            exclusion_gap: Some(active_exclusion_gap(
                earlier_start,
                RewindCaptureMode::Visuals,
            )),
            ..ScreenMemoryRuntime::default()
        };

        begin_exclusion_gap(&mut runtime, active_start, RewindCaptureMode::VisualsAudio);

        assert!(runtime.exclusion_active);
        let gap = runtime.exclusion_gap.unwrap();
        assert_eq!(gap.started_at, earlier_start);
        assert_eq!(
            gap.sources,
            vec![
                CaptureSource::Screen,
                CaptureSource::SystemAudio,
                CaptureSource::Microphone
            ]
        );
    }

    #[test]
    fn discarded_segment_sidecars_are_removed_as_one_retention_unit() {
        let dir = std::env::temp_dir().join(format!(
            "clips-exclusion-discard-{}-{}",
            std::process::id(),
            SEGMENT_COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let paths: Vec<_> = [
            "segment.json",
            "segment.ocr.jsonl",
            "segment.ocr-status.json",
            "segment.transcript.jsonl",
            "segment.transcript-status.json",
        ]
        .into_iter()
        .map(|name| dir.join(name))
        .collect();
        for path in &paths {
            std::fs::write(path, b"private-derived-data").unwrap();
        }

        remove_discarded_sidecars(&paths).unwrap();

        assert!(paths.iter().all(|path| !path.exists()));
        std::fs::remove_dir_all(dir).unwrap();
    }

    fn retention_fixture_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "clips-retention-{label}-{}-{}",
            std::process::id(),
            SEGMENT_COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn write_aged(path: &Path, age: Duration) {
        std::fs::write(path, b"history").unwrap();
        File::options()
            .write(true)
            .open(path)
            .unwrap()
            .set_modified(std::time::SystemTime::now() - age)
            .unwrap();
    }

    const HOUR: Duration = Duration::from_secs(60 * 60);

    #[test]
    fn orphaned_segment_files_age_out_while_live_and_unrelated_files_stay() {
        let dir = retention_fixture_dir("orphans");
        let handoffs = dir.join("agent-handoffs");
        std::fs::create_dir_all(&handoffs).unwrap();
        let expired = [
            "segment-1-0.mov",
            "segment-1-0.system.wav",
            "segment-1-0.microphone.wav",
            "segment-1-0.json",
            "segment-1-0.ocr.jsonl",
            "segment-1-0.transcript.jsonl",
        ];
        let kept = [
            "segment-2-0.mov",
            "segment-3-0.mov",
            "segment-3-0.json",
            "events.jsonl",
            "chapters.json",
            "egress.jsonl",
        ];
        for name in expired {
            write_aged(&dir.join(name), 9 * HOUR);
        }
        write_aged(&dir.join("segment-2-0.mov"), HOUR / 2);
        for name in &kept[1..] {
            write_aged(&dir.join(name), 9 * HOUR);
        }
        write_aged(&handoffs.join("request.mp4"), 9 * HOUR);
        let live = BTreeSet::from(["segment-3-0".to_string()]);

        remove_orphaned_segment_files(
            &reservation_runtime(),
            &dir,
            std::time::SystemTime::now() - 8 * HOUR,
            &live,
        )
        .unwrap();

        assert!(expired.iter().all(|name| !dir.join(name).exists()));
        assert!(kept.iter().all(|name| dir.join(name).exists()));
        assert!(handoffs.join("request.mp4").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn orphan_cleanup_stays_within_its_bundle_directory() {
        let dir = retention_fixture_dir("bundle-boundary");
        let current = dir.join("current").join(SCREEN_MEMORY_DIR);
        let sibling = dir.join("sibling").join(SCREEN_MEMORY_DIR);
        for bundle in [&current, &sibling] {
            std::fs::create_dir_all(bundle).unwrap();
            write_aged(&bundle.join("segment-1-0.mov"), 25 * HOUR);
        }

        remove_orphaned_segment_files(
            &reservation_runtime(),
            &current,
            std::time::SystemTime::now() - 8 * HOUR,
            &BTreeSet::new(),
        )
        .unwrap();

        assert!(!current.join("segment-1-0.mov").exists());
        assert_eq!(
            std::fs::read(sibling.join("segment-1-0.mov")).unwrap(),
            b"history"
        );
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn retention_probe_reports_unreadable_entries_instead_of_absent_history() {
        let result = history_entries_present([Err(std::io::Error::new(
            std::io::ErrorKind::PermissionDenied,
            "injected directory-entry failure",
        ))]);
        assert!(result.unwrap_err().contains("directory entry failed"));
    }

    #[test]
    fn retention_preserves_metadata_errors_other_than_absence() {
        let result = last_written_before(
            Err(std::io::Error::new(
                std::io::ErrorKind::PermissionDenied,
                "injected metadata denial",
            )),
            std::time::SystemTime::now(),
        );
        assert!(result.unwrap_err().contains("injected metadata denial"));
    }

    // Windows caches DirEntry metadata, so unlinking exercises this lookup only on Unix.
    #[cfg(unix)]
    #[test]
    fn retention_treats_a_vanished_file_as_already_removed() {
        let dir = retention_fixture_dir("vanished-file");
        let path = dir.join("segment-1-0.mov");
        write_aged(&path, 9 * HOUR);
        let entry = std::fs::read_dir(&dir).unwrap().next().unwrap().unwrap();
        std::fs::remove_file(&path).unwrap();

        assert!(
            !last_written_before(entry.metadata(), std::time::SystemTime::now() - 8 * HOUR)
                .unwrap()
        );
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn retention_sweep_skips_folders_without_history() {
        let dir = retention_fixture_dir("no-history");
        assert!(!holds_history(&dir).unwrap());
        assert!(!holds_history(&dir.join("missing")).unwrap());
        std::fs::write(dir.join("egress.jsonl"), b"{}").unwrap();
        assert!(!holds_history(&dir).unwrap());
        std::fs::write(dir.join("segment-1-0.mov"), b"history").unwrap();
        assert!(holds_history(&dir).unwrap());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn segment_metadata_preserves_exclusion_taint_and_defaults_legacy_rows() {
        let tainted: ScreenMemorySegmentMetadata = serde_json::from_value(serde_json::json!({
            "id": "segment-1", "path": "/tmp/segment.mp4", "fileName": "segment.mp4",
            "mimeType": "video/mp4", "startedAt": "2026-07-14T12:00:00Z",
            "endedAt": "2026-07-14T12:01:00Z", "durationMs": 60000, "width": 1,
            "height": 1, "bytes": 1, "corrupt": false, "error": null,
            "exclusionTainted": true
        }))
        .unwrap();
        assert!(tainted.exclusion_tainted);
        assert_eq!(tainted.graph_started_elapsed_ms, 0);
        assert_eq!(tainted.graph_ended_elapsed_ms, 0);
        assert_eq!(tainted.capture_mode, RewindCaptureMode::Visuals);

        let legacy: ScreenMemorySegmentMetadata = serde_json::from_value(serde_json::json!({
            "id": "segment-2", "path": "/tmp/segment.mp4", "fileName": "segment.mp4",
            "mimeType": "video/mp4", "startedAt": "2026-07-14T12:00:00Z",
            "endedAt": "2026-07-14T12:01:00Z", "durationMs": 60000, "width": null,
            "height": null, "bytes": 1, "corrupt": false, "error": null
        }))
        .unwrap();
        assert!(!legacy.exclusion_tainted);
        assert_eq!(legacy.capture_mode, RewindCaptureMode::Visuals);
        assert_eq!(legacy.graph_epoch_id, None);
        assert_eq!(legacy.graph_started_elapsed_ms, 0);
        assert_eq!(legacy.graph_ended_elapsed_ms, 0);

        let mut current = legacy.clone();
        current.graph_epoch_id = Some("current-epoch".into());
        current.graph_started_elapsed_ms = 100;
        current.graph_ended_elapsed_ms = 200;
        assert!(segment_overlaps_graph_interval(
            &current,
            "current-epoch",
            150,
            250
        ));
        assert!(!segment_overlaps_graph_interval(
            &current,
            "stale-epoch",
            150,
            250
        ));
        assert!(!segment_overlaps_graph_interval(
            &legacy,
            "current-epoch",
            0,
            1
        ));
    }

    #[test]
    fn transcript_lifecycle_only_indexes_clean_visuals_audio_segments() {
        let system = std::env::temp_dir().join(format!(
            "clips-transcript-system-{}.wav",
            std::process::id()
        ));
        let microphone = std::env::temp_dir().join(format!(
            "clips-transcript-microphone-{}.wav",
            std::process::id()
        ));
        std::fs::write(&system, b"audio").unwrap();
        std::fs::write(&microphone, b"audio").unwrap();
        let mut segment: ScreenMemorySegmentMetadata = serde_json::from_value(serde_json::json!({
            "id": "segment-1", "path": "/tmp/segment.mp4", "fileName": "segment.mp4",
            "mimeType": "video/mp4", "startedAt": "2026-07-14T12:00:00Z",
            "endedAt": "2026-07-14T12:01:00Z", "durationMs": 60000, "width": 1,
            "height": 1, "bytes": 1, "corrupt": false, "error": null,
            "captureMode": "visuals-audio",
            "systemAudioPath": system.clone(),
            "microphonePath": microphone.clone()
        }))
        .unwrap();
        assert!(segment_transcript_eligible(&segment));
        segment.exclusion_tainted = true;
        assert!(!segment_derivatives_eligible(&segment));
        assert!(!segment_transcript_eligible(&segment));
        segment.exclusion_tainted = false;
        segment.corrupt = true;
        assert!(!segment_transcript_eligible(&segment));
        segment.corrupt = false;
        segment.error = Some("capture failed".into());
        assert!(!segment_transcript_eligible(&segment));
        segment.error = None;
        segment.capture_mode = RewindCaptureMode::Visuals;
        assert!(!segment_transcript_eligible(&segment));
        let _ = std::fs::remove_file(system);
        let _ = std::fs::remove_file(microphone);
    }

    #[test]
    fn status_explains_recognized_media_exclusion_and_coverage_gap() {
        let config = ScreenMemoryConfig {
            enabled: true,
            paused: false,
            ..ScreenMemoryConfig::default()
        };
        let coverage = coverage_language(&config, true, false);
        assert!(coverage.contains("entire in-flight media segment was discarded"));
        assert!(coverage.contains("source coverage gap"));
    }

    #[test]
    fn transcript_sidecars_are_deleted_together() {
        let dir = std::env::temp_dir().join(format!(
            "clips-transcript-sidecars-{}-{}",
            std::process::id(),
            SEGMENT_COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let (rows, status) = transcript_sidecar_paths(&dir, "segment/one");
        std::fs::write(&rows, b"{}\n").unwrap();
        std::fs::write(&status, b"{}").unwrap();
        remove_transcript_sidecars(&dir, "segment/one").unwrap();
        assert!(!rows.exists());
        assert!(!status.exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn event_pruning_keeps_the_original_log_when_a_later_line_is_unreadable() {
        struct UnreadableTail;
        impl std::io::Read for UnreadableTail {
            fn read(&mut self, _buffer: &mut [u8]) -> std::io::Result<usize> {
                Err(std::io::Error::other("injected read failure"))
            }
        }
        let dir = retention_fixture_dir("unreadable-events");
        let path = dir.join(SCREEN_MEMORY_EVENTS_JSONL);
        let cutoff = DateTime::parse_from_rfc3339("2026-07-14T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let mut original = serde_json::to_vec(&event("2026-07-14T11:59:59Z")).unwrap();
        original.push(b'\n');
        let first_line_len = original.len();
        original.extend_from_slice(&serde_json::to_vec(&event("2026-07-14T12:00:01Z")).unwrap());
        std::fs::write(&path, &original).unwrap();

        let reader = BufReader::new(std::io::Read::chain(
            std::io::Cursor::new(&original[..first_line_len]),
            UnreadableTail,
        ));
        let result = prune_events_from_reader(
            reader,
            &path,
            cutoff,
            &[(cutoff, cutoff + ChronoDuration::hours(1))],
        );

        assert!(result.unwrap_err().contains("events read failed"));
        assert_eq!(std::fs::read(&path).unwrap(), original);
        assert!(!path.with_extension("jsonl.tmp").exists());
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 1);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn malformed_events_are_quarantined_without_blocking_retention() {
        let dir = retention_fixture_dir("invalid-events");
        let path = dir.join(SCREEN_MEMORY_EVENTS_JSONL);
        let cutoff = DateTime::parse_from_rfc3339("2026-07-14T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let mut original = serde_json::to_vec(&event("2026-07-14T11:59:59Z")).unwrap();
        original.extend_from_slice(b"\n{incomplete event}\n\xff\n");
        let mut expected = serde_json::to_vec(&event("2026-07-14T12:00:01Z")).unwrap();
        expected.push(b'\n');
        original.extend_from_slice(&expected);
        std::fs::write(&path, original).unwrap();
        let source_modified = std::fs::metadata(&path).unwrap().modified().unwrap();
        let event_log = Mutex::new(());
        let coverage = [(cutoff, cutoff + ChronoDuration::hours(1))];

        prune_events_path(&event_log, &path, cutoff, &coverage).unwrap();

        assert_eq!(std::fs::read(&path).unwrap(), expected);
        let quarantines = std::fs::read_dir(&dir)
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .filter(|path| {
                path.file_name()
                    .unwrap()
                    .to_str()
                    .unwrap()
                    .starts_with("segment-events-quarantine-")
            })
            .collect::<Vec<_>>();
        assert_eq!(quarantines.len(), 1);
        let quarantine = &quarantines[0];
        assert_eq!(
            std::fs::metadata(quarantine).unwrap().modified().unwrap(),
            source_modified
        );
        assert_eq!(
            std::fs::read(quarantine).unwrap(),
            b"{incomplete event}\n\xff\n"
        );
        prune_events_path(&event_log, &path, cutoff, &coverage).unwrap();
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 2);
        remove_orphaned_segment_files(
            &reservation_runtime(),
            &dir,
            std::time::SystemTime::now() - 8 * HOUR,
            &BTreeSet::new(),
        )
        .unwrap();
        assert!(quarantine.exists());
        File::options()
            .write(true)
            .open(quarantine)
            .unwrap()
            .set_modified(std::time::SystemTime::now() - 9 * HOUR)
            .unwrap();
        remove_orphaned_segment_files(
            &reservation_runtime(),
            &dir,
            std::time::SystemTime::now() - 8 * HOUR,
            &BTreeSet::new(),
        )
        .unwrap();
        assert!(!quarantine.exists());
        assert_eq!(std::fs::read(&path).unwrap(), expected);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn event_pruning_rewrites_a_complete_log_with_retained_events() {
        let dir = retention_fixture_dir("complete-events");
        let path = dir.join(SCREEN_MEMORY_EVENTS_JSONL);
        let cutoff = DateTime::parse_from_rfc3339("2026-07-14T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let mut original = serde_json::to_vec(&event("2026-07-14T11:59:59Z")).unwrap();
        original.push(b'\n');
        let retained = serde_json::to_vec(&event("2026-07-14T12:00:01Z")).unwrap();
        original.extend_from_slice(&retained);
        std::fs::write(&path, original).unwrap();

        prune_events_path(
            &Mutex::new(()),
            &path,
            cutoff,
            &[(cutoff, cutoff + ChronoDuration::hours(1))],
        )
        .unwrap();

        let mut expected = retained;
        expected.push(b'\n');
        assert_eq!(std::fs::read(&path).unwrap(), expected);
        assert!(!path.with_extension("jsonl.tmp").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn stopped_producer_cannot_recreate_a_cleared_event_log() {
        let dir = retention_fixture_dir("clear-pending-producer");
        let path = dir.join(SCREEN_MEMORY_EVENTS_JSONL);
        std::fs::write(&path, b"old history\n").unwrap();
        let event_log = Arc::new(Mutex::new(()));
        let stop = Arc::new(AtomicBool::new(false));
        let clear = event_log.lock().unwrap();
        let (pending_tx, pending_rx) = std::sync::mpsc::channel();
        let worker_log = event_log.clone();
        let worker_path = path.clone();
        let worker_stop = stop.clone();
        let worker = std::thread::spawn(move || {
            pending_tx.send(()).unwrap();
            append_event_path(
                &worker_log,
                &worker_path,
                &event("2026-07-14T12:00:00Z"),
                Some(&worker_stop),
            )
        });
        pending_rx.recv().unwrap();
        stop.store(true, Ordering::Relaxed);
        std::fs::remove_file(&path).unwrap();
        drop(clear);

        assert!(!worker.join().unwrap().unwrap());
        assert!(!path.exists());
        assert!(append_event_path(
            &event_log,
            &path,
            &event("2026-07-14T12:01:00Z"),
            Some(&AtomicBool::new(false)),
        )
        .unwrap());
        assert_eq!(std::fs::read_to_string(&path).unwrap().lines().count(), 1);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn clear_history_removes_dangling_history_links() {
        let dir = retention_fixture_dir("clear-dangling-link");
        let path = dir.join("segment-interrupted.mp4");
        std::os::unix::fs::symlink(dir.join("missing-capture.mp4"), &path).unwrap();

        clear_history_files(&dir, None, None).unwrap();

        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 0);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn clear_history_removes_entries_whose_metadata_cannot_be_read() {
        let dir = retention_fixture_dir("clear-unreadable-metadata");
        std::fs::write(dir.join("segment-broken.json"), b"not metadata").unwrap();
        std::fs::write(dir.join("segment-broken.mp4"), b"captured screen").unwrap();

        clear_history_files(&dir, None, None).unwrap();

        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 0);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn clear_history_fails_when_an_entry_cannot_be_removed() {
        use std::os::unix::fs::PermissionsExt;

        let dir = retention_fixture_dir("clear-locked-entry");
        std::fs::write(dir.join("segment-locked.mp4"), b"captured screen").unwrap();
        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o555)).unwrap();

        let result = clear_history_files(&dir, None, None);

        std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o755)).unwrap();
        assert!(result.is_err());
        assert!(dir.join("segment-locked.mp4").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn clear_history_keeps_agent_handoff_directories() {
        let dir = retention_fixture_dir("clear-keeps-handoffs");
        let handoffs = dir.join("agent-handoffs");
        std::fs::create_dir_all(&handoffs).unwrap();
        std::fs::write(handoffs.join("handoff-1.json"), b"{}").unwrap();

        clear_history_files(&dir, None, None).unwrap();

        assert!(handoffs.join("handoff-1.json").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn clear_history_waits_for_a_chapter_rebuild_that_already_read_history() {
        let dir = retention_fixture_dir("clear-during-chapter-rebuild");
        let chapters = Arc::new(Mutex::new(()));
        let (read_tx, read_rx) = std::sync::mpsc::channel();
        let (resume_tx, resume_rx) = std::sync::mpsc::channel::<()>();
        let rebuild_chapters = chapters.clone();
        let rebuild_dir = dir.clone();
        let rebuild = std::thread::spawn(move || {
            refresh_chapters_path(&rebuild_chapters, &rebuild_dir, || {
                read_tx.send(()).unwrap();
                resume_rx.recv().unwrap();
                Ok((vec![segment("segment-before-clear")], Vec::new()))
            })
        });
        read_rx.recv().unwrap();
        let (finished_tx, finished_rx) = std::sync::mpsc::channel();
        let clear_chapters = chapters.clone();
        let clear_dir = dir.clone();
        let clear = std::thread::spawn(move || {
            finished_tx
                .send(clear_history_files(&clear_dir, Some(&clear_chapters), None))
                .unwrap();
        });

        assert!(matches!(
            finished_rx.recv_timeout(Duration::from_millis(100)),
            Err(std::sync::mpsc::RecvTimeoutError::Timeout)
        ));
        resume_tx.send(()).unwrap();
        rebuild.join().unwrap().unwrap();
        finished_rx
            .recv_timeout(Duration::from_secs(5))
            .unwrap()
            .unwrap();
        clear.join().unwrap();

        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 0);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_segment_finalizing_for_earlier_history_cannot_outlive_clear_history() {
        let gate = HistoryClearGate::default();
        let before_clear = gate.generation();

        drop(gate.begin_clear().unwrap());

        assert!(gate.lock_unless_cleared(before_clear).unwrap().is_none());
        assert!(gate
            .lock_unless_cleared(gate.generation())
            .unwrap()
            .is_some());
    }

    #[test]
    fn clear_history_waits_for_a_segment_that_is_already_finalizing() {
        let gate = Arc::new(HistoryClearGate::default());
        let finalizing = gate
            .lock_unless_cleared(gate.generation())
            .unwrap()
            .unwrap();
        let (finished_tx, finished_rx) = std::sync::mpsc::channel();
        let clear_gate = gate.clone();
        let clear = std::thread::spawn(move || {
            drop(clear_gate.begin_clear().unwrap());
            finished_tx.send(()).unwrap();
        });

        assert!(matches!(
            finished_rx.recv_timeout(Duration::from_millis(100)),
            Err(std::sync::mpsc::RecvTimeoutError::Timeout)
        ));
        drop(finalizing);
        finished_rx.recv_timeout(Duration::from_secs(5)).unwrap();
        clear.join().unwrap();
    }

    fn write_segment_fixture(dir: &Path, id: &str) -> (PathBuf, PathBuf) {
        let media_path = dir.join(format!("{id}.mp4"));
        std::fs::write(&media_path, b"captured screen").unwrap();
        let mut metadata = segment(id);
        metadata.path = media_path.clone();
        let metadata_path = dir.join(format!("{id}.json"));
        std::fs::write(&metadata_path, serde_json::to_vec(&metadata).unwrap()).unwrap();
        (metadata_path, media_path)
    }

    fn reservation_runtime() -> Mutex<ScreenMemoryRuntime> {
        Mutex::new(ScreenMemoryRuntime::default())
    }

    #[test]
    fn orphan_cleanup_keeps_a_file_reserved_since_the_metadata_pass_until_release() {
        let dir = retention_fixture_dir("orphan-reserved");
        write_aged(&dir.join("segment-1-0.mov"), 25 * HOUR);
        write_aged(&dir.join("segment-2-0.mov"), 25 * HOUR);
        let runtime = reservation_runtime();
        runtime
            .lock()
            .unwrap()
            .segment_reservations
            .reserve("segment-1-0", "clip")
            .unwrap();
        let sweep = || {
            remove_orphaned_segment_files(
                &runtime,
                &dir,
                std::time::SystemTime::now() - 8 * HOUR,
                &BTreeSet::new(),
            )
            .unwrap()
        };

        sweep();
        assert!(dir.join("segment-1-0.mov").exists());
        assert!(!dir.join("segment-2-0.mov").exists());

        runtime
            .lock()
            .unwrap()
            .segment_reservations
            .release("segment-1-0", "clip");
        sweep();
        assert!(!dir.join("segment-1-0.mov").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_reserved_segment_survives_pruning_until_it_is_released() {
        let dir = retention_fixture_dir("reserved-survives-prune");
        let (metadata_path, media_path) = write_segment_fixture(&dir, "segment-kept");
        let runtime = reservation_runtime();
        reserve_verified_segment(&runtime, &metadata_path, "segment-kept", "clip").unwrap();
        let remove_media = || std::fs::remove_file(&media_path).map_err(|e| e.to_string());

        assert!(!delete_unless_reserved(&runtime, "segment-kept", remove_media).unwrap());
        assert!(media_path.exists());

        runtime
            .lock()
            .unwrap()
            .segment_reservations
            .release("segment-kept", "clip");
        assert!(delete_unless_reserved(&runtime, "segment-kept", remove_media).unwrap());
        assert!(!media_path.exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_segment_being_pruned_refuses_a_new_reservation() {
        let dir = retention_fixture_dir("pruning-refuses-pin");
        let (metadata_path, media_path) = write_segment_fixture(&dir, "segment-going");
        let runtime = reservation_runtime();

        let deleted = delete_unless_reserved(&runtime, "segment-going", || {
            // The media is still on disk here, so only the shared claim can refuse this pin.
            assert!(media_path.exists());
            assert!(
                reserve_verified_segment(&runtime, &metadata_path, "segment-going", "clip")
                    .is_err()
            );
            std::fs::remove_file(&media_path).map_err(|e| e.to_string())?;
            std::fs::remove_file(&metadata_path).map_err(|e| e.to_string())
        })
        .unwrap();

        assert!(deleted);
        assert!(runtime.lock().unwrap().segment_reservations.pins.is_empty());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_consumer_cannot_reserve_media_that_is_already_deleted() {
        let dir = retention_fixture_dir("pin-deleted-media");
        let (metadata_path, media_path) = write_segment_fixture(&dir, "segment-gone");
        std::fs::remove_file(&media_path).unwrap();
        let runtime = reservation_runtime();

        assert!(
            reserve_verified_segment(&runtime, &metadata_path, "segment-gone", "clip").is_err()
        );
        std::fs::remove_file(&metadata_path).unwrap();
        assert!(
            reserve_verified_segment(&runtime, &metadata_path, "segment-gone", "clip").is_err()
        );

        assert!(runtime.lock().unwrap().segment_reservations.pins.is_empty());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_failed_deletion_releases_its_claim_and_reports_the_failure() {
        let runtime = reservation_runtime();

        let result = delete_unless_reserved(&runtime, "segment-stuck", || {
            Err::<(), _>("locked".to_string())
        });

        assert_eq!(result, Err("locked".to_string()));
        assert!(runtime
            .lock()
            .unwrap()
            .segment_reservations
            .deleting
            .is_empty());
    }

    #[test]
    fn a_held_segment_expires_on_the_same_cutoff_as_finalized_history() {
        let cutoff = DateTime::parse_from_rfc3339("2026-07-14T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);

        assert!(suspended_segment_expired("2026-07-14T11:59:59Z", cutoff).unwrap());
        assert!(!suspended_segment_expired("2026-07-14T12:00:00Z", cutoff).unwrap());
        assert!(!suspended_segment_expired("2026-07-14T12:00:01Z", cutoff).unwrap());
        assert!(suspended_segment_expired("not a time", cutoff).is_err());
    }

    #[test]
    fn clear_history_waits_for_an_event_log_rewrite_before_removing_files() {
        let dir = retention_fixture_dir("clear-during-rewrite");
        let path = dir.join(SCREEN_MEMORY_EVENTS_JSONL);
        let temporary_path = path.with_extension("jsonl.tmp");
        std::fs::write(&path, b"old history").unwrap();
        std::fs::write(&temporary_path, b"retained history").unwrap();
        let event_log = Arc::new(Mutex::new(()));
        let rewrite = event_log.lock().unwrap();
        let (started_tx, started_rx) = std::sync::mpsc::channel();
        let (finished_tx, finished_rx) = std::sync::mpsc::channel();
        let clear_dir = dir.clone();
        let clear_log = event_log.clone();
        let clear = std::thread::spawn(move || {
            started_tx.send(()).unwrap();
            finished_tx
                .send(clear_history_files(&clear_dir, None, Some(&clear_log)))
                .unwrap();
        });
        started_rx.recv().unwrap();
        assert!(matches!(
            finished_rx.recv_timeout(Duration::from_millis(100)),
            Err(std::sync::mpsc::RecvTimeoutError::Timeout)
        ));
        std::fs::rename(temporary_path, &path).unwrap();
        drop(rewrite);
        finished_rx
            .recv_timeout(Duration::from_secs(5))
            .unwrap()
            .unwrap();
        clear.join().unwrap();
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 0);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn clear_history_waits_for_an_egress_log_rewrite() {
        let dir = retention_fixture_dir("clear-during-egress-rewrite");
        let path = dir.join("egress.jsonl");
        let temporary_path = path.with_extension("jsonl.sanitize-1");
        std::fs::write(&path, b"old receipts").unwrap();
        std::fs::write(&temporary_path, b"rewritten receipts").unwrap();
        let rewrite = crate::rewind_egress::lock_log().unwrap();
        let (finished_tx, finished_rx) = std::sync::mpsc::channel();
        let clear_dir = dir.clone();
        let clear = std::thread::spawn(move || {
            finished_tx
                .send(clear_history_files(&clear_dir, None, None))
                .unwrap();
        });
        assert!(matches!(
            finished_rx.recv_timeout(Duration::from_millis(100)),
            Err(std::sync::mpsc::RecvTimeoutError::Timeout)
        ));
        std::fs::rename(temporary_path, &path).unwrap();
        drop(rewrite);
        finished_rx
            .recv_timeout(Duration::from_secs(5))
            .unwrap()
            .unwrap();
        clear.join().unwrap();
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 0);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn suspended_segment_events_remain_within_their_exact_capture_coverage() {
        let cutoff = DateTime::parse_from_rfc3339("2026-07-14T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let coverage = in_flight_event_coverage(
            None,
            Some(("2026-07-14T12:01:00Z", "2026-07-14T12:05:00Z")),
            cutoff + ChronoDuration::hours(1),
        )
        .unwrap();
        let retained = retain_events_with_media_coverage(
            vec![
                event("2026-07-14T11:59:59Z"),
                event("2026-07-14T12:03:00Z"),
                event("2026-07-14T12:06:00Z"),
            ],
            cutoff,
            &coverage,
        );
        assert_eq!(
            retained
                .iter()
                .map(|event| event.captured_at.as_str())
                .collect::<Vec<_>>(),
            ["2026-07-14T12:03:00Z"]
        );
        assert!(
            in_flight_event_coverage(None, Some(("invalid", "2026-07-14T12:05:00Z")), cutoff)
                .is_err()
        );
    }

    #[test]
    fn retains_only_parseable_events_within_the_retention_window() {
        let cutoff = DateTime::parse_from_rfc3339("2026-07-14T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let events = retain_events_since(
            vec![
                event("2026-07-14T11:59:59Z"),
                event("2026-07-14T12:00:00Z"),
                event("not-a-date"),
            ],
            cutoff,
        );

        assert_eq!(events.len(), 1);
        assert_eq!(events[0].captured_at, "2026-07-14T12:00:00Z");
    }

    #[test]
    fn app_context_is_pruned_with_media_while_coverage_gaps_remain_visible() {
        let cutoff = DateTime::parse_from_rfc3339("2026-07-14T12:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let coverage = [(
            DateTime::parse_from_rfc3339("2026-07-14T12:05:00Z")
                .unwrap()
                .with_timezone(&Utc),
            DateTime::parse_from_rfc3339("2026-07-14T12:10:00Z")
                .unwrap()
                .with_timezone(&Utc),
        )];
        let mut gap = event("2026-07-14T12:03:00Z");
        gap.source = "coverage-gap".into();
        let events = retain_events_with_media_coverage(
            vec![
                event("2026-07-14T12:02:00Z"),
                gap,
                event("2026-07-14T12:06:00Z"),
            ],
            cutoff,
            &coverage,
        );

        assert_eq!(events.len(), 2);
        assert_eq!(events[0].source, "coverage-gap");
        assert_eq!(events[1].captured_at, "2026-07-14T12:06:00Z");
    }

    #[test]
    fn temporary_audio_refcounts_restore_the_persisted_base_mode() {
        assert_eq!(
            effective_mode(RewindCaptureMode::Visuals, 0),
            RewindCaptureMode::Visuals
        );
        assert_eq!(
            effective_mode(RewindCaptureMode::Visuals, 1),
            RewindCaptureMode::VisualsAudio
        );
        assert_eq!(
            effective_mode(RewindCaptureMode::Visuals, 2),
            RewindCaptureMode::VisualsAudio
        );
        assert_eq!(
            effective_mode(RewindCaptureMode::VisualsAudio, 0),
            RewindCaptureMode::VisualsAudio
        );

        let mut runtime = ScreenMemoryRuntime::default();
        runtime.temporary_audio_consumers.insert(
            "meeting-whisper".into(),
            TemporaryAudioConsumer {
                graph_lease_id: "meeting-lease".into(),
            },
        );
        runtime.temporary_audio_consumers.insert(
            "rewind-clip".into(),
            TemporaryAudioConsumer {
                graph_lease_id: "clip-lease".into(),
            },
        );
        assert_eq!(
            requested_sources(effective_mode(
                RewindCaptureMode::Visuals,
                runtime.temporary_audio_consumers.len()
            )),
            vec![
                CaptureSource::Screen,
                CaptureSource::SystemAudio,
                CaptureSource::Microphone
            ]
        );
        runtime.temporary_audio_consumers.remove("rewind-clip");
        assert_eq!(
            effective_mode(
                RewindCaptureMode::Visuals,
                runtime.temporary_audio_consumers.len()
            ),
            RewindCaptureMode::VisualsAudio
        );
        runtime.temporary_audio_consumers.remove("meeting-whisper");
        assert_eq!(
            effective_mode(
                RewindCaptureMode::Visuals,
                runtime.temporary_audio_consumers.len()
            ),
            RewindCaptureMode::Visuals
        );
    }

    #[test]
    fn temporary_audio_requires_a_live_unpaused_rewind_producer() {
        assert!(temporary_audio_lease_available(
            true, false, true, true, false
        ));
        assert!(!temporary_audio_lease_available(
            false, false, true, true, true
        ));
        assert!(!temporary_audio_lease_available(
            true, true, true, true, true
        ));
        assert!(!temporary_audio_lease_available(
            true, false, false, true, true
        ));
        assert!(!temporary_audio_lease_available(
            true, false, true, false, false
        ));
    }

    #[test]
    fn deferred_capture_mode_restore_fires_only_for_a_stale_upgraded_producer() {
        assert!(capture_mode_restore_decision(
            true,
            false,
            Some(RewindCaptureMode::VisualsAudio),
            RewindCaptureMode::Visuals,
            0
        ));
        assert!(!capture_mode_restore_decision(
            true,
            false,
            Some(RewindCaptureMode::VisualsAudio),
            RewindCaptureMode::Visuals,
            1
        ));
        assert!(!capture_mode_restore_decision(
            true,
            false,
            Some(RewindCaptureMode::Visuals),
            RewindCaptureMode::Visuals,
            0
        ));
        assert!(!capture_mode_restore_decision(
            true,
            false,
            Some(RewindCaptureMode::VisualsAudio),
            RewindCaptureMode::VisualsAudio,
            0
        ));
        assert!(!capture_mode_restore_decision(
            true,
            false,
            None,
            RewindCaptureMode::Visuals,
            0
        ));
        assert!(!capture_mode_restore_decision(
            false,
            false,
            Some(RewindCaptureMode::VisualsAudio),
            RewindCaptureMode::Visuals,
            0
        ));
        assert!(!capture_mode_restore_decision(
            true,
            true,
            Some(RewindCaptureMode::VisualsAudio),
            RewindCaptureMode::Visuals,
            0
        ));
    }

    #[test]
    fn terminal_handoffs_do_not_retain_agent_reason_text() {
        let mut object = serde_json::json!({
            "status": "pending",
            "reason": "private words from the requested interval"
        })
        .as_object()
        .unwrap()
        .clone();
        scrub_terminal_handoff_fields(&mut object, "processing");
        assert!(object.contains_key("reason"));
        scrub_terminal_handoff_fields(&mut object, "declined");
        assert!(!object.contains_key("reason"));
    }
}
