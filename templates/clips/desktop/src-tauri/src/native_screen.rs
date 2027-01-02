use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, VecDeque};
use std::fs::File;
use std::io::{ErrorKind, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Condvar, Mutex, MutexGuard, OnceLock, PoisonError};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

#[cfg(target_os = "macos")]
use tauri::PhysicalPosition;

#[cfg(target_os = "macos")]
use core_graphics::display::{CGDisplay, CGPoint};
#[cfg(target_os = "macos")]
use screencapturekit::audio_devices::AudioInputDevice;
#[cfg(target_os = "macos")]
use screencapturekit::cg::CGRect;
#[cfg(target_os = "macos")]
use screencapturekit::content_sharing_picker::{
    SCContentSharingPicker, SCContentSharingPickerConfiguration, SCContentSharingPickerMode,
    SCPickerOutcome,
};
#[cfg(target_os = "macos")]
use screencapturekit::error::SCError;
#[cfg(target_os = "macos")]
use screencapturekit::recording_output::{
    SCRecordingOutput, SCRecordingOutputCodec, SCRecordingOutputConfiguration,
    SCRecordingOutputDelegate, SCRecordingOutputFileType,
};
#[cfg(target_os = "macos")]
use screencapturekit::shareable_content::{SCDisplay, SCShareableContent, SCWindow};
#[cfg(target_os = "macos")]
use screencapturekit::stream::{
    configuration::SCStreamConfiguration,
    content_filter::{SCContentFilter, SCShareableContentStyle},
    delegate_trait::SCStreamDelegateTrait,
    output_trait::SCStreamOutputTrait,
    output_type::SCStreamOutputType,
    sc_stream::SCStream,
};
use std::ops::Range;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, AtomicUsize, Ordering};

pub(crate) const QUICKTIME_RECORDING_MIME_TYPE: &str = "video/quicktime";
pub(crate) const MP4_RECORDING_MIME_TYPE: &str = "video/mp4";
const CAPTURE_FINALIZE_INCOMPLETE_PREFIX: &str = "capture finalize incomplete: ";
const CAPTURE_STOP_PENDING_PREFIX: &str = "capture stop pending: ";
#[cfg(target_os = "macos")]
const CAMERA_WINDOW_TRACKER_INTERVAL: Duration = Duration::from_millis(750);

#[cfg(target_os = "macos")]
#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGPreflightScreenCaptureAccess() -> bool;
}

#[cfg(target_os = "macos")]
fn has_screen_capture_permission() -> bool {
    // SAFETY: CoreGraphics preflight takes no pointers and only returns the
    // cached TCC decision for the calling process. It does not prompt.
    unsafe { CGPreflightScreenCaptureAccess() }
}

#[cfg(target_os = "macos")]
fn looks_like_screen_capture_permission_error(err: &str) -> bool {
    let lower = err.to_ascii_lowercase();
    lower.contains("declined tcc")
        || lower.contains("screen recording permission denied")
        || lower.contains("window, display capture")
}

fn screen_capture_permission_message(action: &str) -> String {
    format!(
        "Screen Recording permission denied while {action}. Open System Settings > Privacy & Security > Screen & System Audio Recording, enable Clips, restart Clips, and try again."
    )
}

#[cfg(target_os = "macos")]
fn should_skip_screencapture_fallback(sck_err: &str) -> Option<String> {
    if !has_screen_capture_permission() || looks_like_screen_capture_permission_error(sck_err) {
        Some(screen_capture_permission_message(
            "starting the native screen recorder",
        ))
    } else {
        None
    }
}
const GCS_CHUNK_ALIGN_BYTES: usize = 256 * 1024;
const UPLOAD_CHUNK_BYTES: usize = 15 * GCS_CHUNK_ALIGN_BYTES; // 3.75 MiB
const COMPRESSION_ENABLED: bool = true;
const TRANSCODE_THRESHOLD_BYTES: u64 = 24 * 1024 * 1024;
const DEFAULT_MAX_UPLOAD_BYTES: u64 = 2 * 1024 * 1024 * 1024;
const TRANSCODE_FRAME_RATE_LIMIT: u32 = 30;
const NORMALIZED_AUDIO_BITRATE_KBPS: u32 = 160;
const AUDIO_LOUDNESS_FILTER: &str = "loudnorm=I=-16:TP=-1.5:LRA=11";
const AUDIO_SIGNAL_MIN_MEAN_VOLUME_DB: f64 = -60.0;
const AUDIO_SIGNAL_MIN_MAX_VOLUME_DB: f64 = -30.0;
const AUDIO_DOWNMIX_FILTER: &str =
    "aformat=channel_layouts=stereo,pan=stereo|FL=0.5*FL+0.5*FR|FR=0.5*FL+0.5*FR";
const AUDIO_DENOISE_FILTER: &str = "afftdn=nr=10:nf=-50:tn=1";
const AUDIO_OUTPUT_SAMPLE_RATE: u32 = 48000;

const AUDIO_MIC_PREGAIN_FILTER: &str = "volume=12dB";
const AUDIO_DOWNMIX_MAKEUP_FILTER: &str = "volume=6dB";

fn audio_filter_chain(downmix: bool, denoise: bool, mic_pregain: bool) -> String {
    let mut filters = Vec::new();
    if downmix {
        filters.push(AUDIO_DOWNMIX_FILTER);
        filters.push(AUDIO_DOWNMIX_MAKEUP_FILTER);
    }
    if denoise {
        filters.push(AUDIO_DENOISE_FILTER);
    }
    if mic_pregain {
        filters.push(AUDIO_MIC_PREGAIN_FILTER);
    }
    filters.push(AUDIO_LOUDNESS_FILTER);
    filters.join(",")
}

#[cfg(all(test, target_os = "macos"))]
mod fragment_fence_backend_tests {
    use super::*;

    #[test]
    fn fragment_fence_rejects_unsupported_backend() {
        let child = Command::new("/usr/bin/true").spawn().unwrap();
        let backend = NativeFullscreenBackend::Screencapture {
            child,
            output_path: PathBuf::from("/tmp/next.mp4"),
        };
        assert!(backend
            .request_fragment_fence(PathBuf::from("/tmp/next.mp4"))
            .is_err());
    }
}
const NATIVE_CAPTURE_FPS: u32 = 24;
const NATIVE_MOTION_CAPTURE_FPS: u32 = 60;

fn default_native_capture_frame_rate() -> u32 {
    NATIVE_CAPTURE_FPS
}

fn should_preserve_source_timeline(capture_frame_rate: u32) -> bool {
    capture_frame_rate == NATIVE_MOTION_CAPTURE_FPS
}

fn validated_capture_frame_rate(value: Option<u32>) -> Result<u32, String> {
    match value.unwrap_or(NATIVE_CAPTURE_FPS) {
        NATIVE_CAPTURE_FPS => Ok(NATIVE_CAPTURE_FPS),
        NATIVE_MOTION_CAPTURE_FPS => Ok(NATIVE_MOTION_CAPTURE_FPS),
        value => Err(format!("Unsupported capture frame rate: {value}.")),
    }
}

/// Passive Rewind's lower-cost cadence. Only `NativeCaptureProfile::REWIND_PASSIVE`
/// uses it: it is not a capture rate a Clip can ask for.
const REWIND_PASSIVE_CAPTURE_FPS: u32 = 5;

/// The rate a Clip attached to the shared Rewind producer records at. Its
/// writer and its demand on the producer both use it, so the producer always
/// runs at the attached Clip's own rate.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
const REWIND_SHARED_CLIP_FPS: u32 = NATIVE_CAPTURE_FPS;

/// The cadence a Rewind producer starts at when it is the screen's only
/// consumer. An explicit Clip attached later demands its own rate on top.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) struct NativeCaptureProfile {
    name: &'static str,
    fps: u32,
}

impl NativeCaptureProfile {
    const ORDINARY: Self = Self {
        name: "ordinary",
        fps: NATIVE_CAPTURE_FPS,
    };
    const REWIND_PASSIVE: Self = Self {
        name: "rewind-passive",
        fps: REWIND_PASSIVE_CAPTURE_FPS,
    };

    /// Rewind's sole-passive profile: 5 fps only when the default-off
    /// `rewindPassiveFiveFps` flag is on, otherwise today's ordinary rate.
    pub(crate) fn rewind(flag_enabled: bool) -> Self {
        if flag_enabled {
            Self::REWIND_PASSIVE
        } else {
            Self::ORDINARY
        }
    }

    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn fps(self) -> u32 {
        self.fps
    }

    pub(crate) fn name(self) -> &'static str {
        self.name
    }
}

/// A Clip's demand on a shared producer must be a rate a Clip may record at:
/// the passive 5 fps profile is never admitted here.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn validated_clip_demand_frame_rate(frame_rate: u32) -> Result<u32, String> {
    validated_capture_frame_rate(Some(frame_rate))
}

#[cfg(test)]
mod capture_profile_tests {
    use super::*;

    #[test]
    fn rewind_profile_is_default_off_and_fixed_at_five_when_enabled() {
        assert_eq!(
            NativeCaptureProfile::rewind(false),
            NativeCaptureProfile::ORDINARY
        );
        assert_eq!(
            NativeCaptureProfile::rewind(false).fps(),
            NATIVE_CAPTURE_FPS
        );
        assert_eq!(NativeCaptureProfile::rewind(false).fps(), 24);
        assert_eq!(
            NativeCaptureProfile::rewind(true),
            NativeCaptureProfile::REWIND_PASSIVE
        );
        assert_eq!(NativeCaptureProfile::rewind(true).fps(), 5);
    }

    #[test]
    fn five_fps_is_admitted_only_as_the_passive_profile() {
        assert!(validated_capture_frame_rate(Some(REWIND_PASSIVE_CAPTURE_FPS)).is_err());
        assert!(validated_clip_demand_frame_rate(REWIND_PASSIVE_CAPTURE_FPS).is_err());
        assert_eq!(
            validated_clip_demand_frame_rate(NATIVE_CAPTURE_FPS),
            Ok(NATIVE_CAPTURE_FPS)
        );
        assert_eq!(
            validated_clip_demand_frame_rate(NATIVE_MOTION_CAPTURE_FPS),
            Ok(NATIVE_MOTION_CAPTURE_FPS)
        );
    }

    #[test]
    fn a_clip_on_the_shared_rewind_producer_keeps_the_ordinary_clip_rate() {
        assert_eq!(REWIND_SHARED_CLIP_FPS, NATIVE_CAPTURE_FPS);
        assert_eq!(
            validated_clip_demand_frame_rate(REWIND_SHARED_CLIP_FPS),
            Ok(NATIVE_CAPTURE_FPS)
        );
    }
}

const MOTION_CAPTURE_EXCLUDES_RICH_TRACKS: &str = "Motion takes record without Rich recordings tracks: rich tracks don't carry capture metadata or the motion duration limit. Start the Motion take with rich tracks off, or capture at Normal quality.";
const AGENT_CAPTURE_REFUSES_WINDOW: &str = "Agent capture records the full screen only, not a single window. Choose Full screen, then arm agent capture again.";
const AGENT_CAPTURE_REFUSES_REGION: &str = "Agent capture records the full screen only, not a region. Choose Full screen, then arm agent capture again.";
const NATIVE_DISPLAY_UNAVAILABLE: &str = "display_unavailable: The screen armed for agent capture is no longer connected. Arm agent capture again and choose a screen.";
const AGENT_CAPTURE_NEEDS_UPLOAD: &str = "upload_credentials_missing: Agent capture uploads every take, so it needs a signed-in Clips session. Sign in to Clips, then arm agent capture again.";

/// An agent's bounded take records exactly the screen it was armed on, and it
/// must be able to upload, because its duration watchdog may be what ends it.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn validate_bounded_take(
    agent_bounded: bool,
    display_id: Option<u32>,
    server_url: Option<&str>,
) -> Result<(), String> {
    if !agent_bounded {
        return Ok(());
    }
    if display_id.is_none() {
        return Err(NATIVE_DISPLAY_UNAVAILABLE.into());
    }
    if server_url.is_none_or(|url| url.trim().is_empty()) {
        return Err(AGENT_CAPTURE_NEEDS_UPLOAD.into());
    }
    Ok(())
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn check_required_display(available: &[u32], display_id: u32) -> Result<(), String> {
    if available.contains(&display_id) {
        Ok(())
    } else {
        Err(NATIVE_DISPLAY_UNAVAILABLE.into())
    }
}

/// Picks the display a capture records, falling back to the first one when the
/// target is gone. A bounded take records only its armed display, so it fails
/// instead, including when its stream restarts mid-take.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn select_capture_display<'a, T>(
    displays: &'a [T],
    display_id: impl Fn(&T) -> u32,
    target_display_id: Option<u32>,
    require_target_display: bool,
) -> Result<&'a T, String> {
    let target =
        target_display_id.and_then(|id| displays.iter().find(|display| display_id(display) == id));
    if require_target_display {
        return target.ok_or_else(|| NATIVE_DISPLAY_UNAVAILABLE.to_string());
    }
    target
        .or_else(|| displays.first())
        .ok_or_else(|| "No displays available for ScreenCaptureKit recording.".to_string())
}

fn validate_capture_request(
    capture_frame_rate: u32,
    rich_tracks: bool,
    agent_bounded: bool,
    window_selected: bool,
    region_selected: bool,
) -> Result<(), String> {
    if rich_tracks && capture_frame_rate == NATIVE_MOTION_CAPTURE_FPS {
        return Err(MOTION_CAPTURE_EXCLUDES_RICH_TRACKS.into());
    }
    if agent_bounded && window_selected {
        return Err(AGENT_CAPTURE_REFUSES_WINDOW.into());
    }
    if agent_bounded && region_selected {
        return Err(AGENT_CAPTURE_REFUSES_REGION.into());
    }
    Ok(())
}

#[cfg(test)]
mod capture_request_tests {
    use super::{
        validate_capture_request, AGENT_CAPTURE_REFUSES_REGION, AGENT_CAPTURE_REFUSES_WINDOW,
        MOTION_CAPTURE_EXCLUDES_RICH_TRACKS, NATIVE_CAPTURE_FPS, NATIVE_MOTION_CAPTURE_FPS,
    };

    #[test]
    fn a_bounded_take_records_only_its_armed_screen_even_when_restarting() {
        use super::{select_capture_display, NATIVE_DISPLAY_UNAVAILABLE};
        let displays = [1_u32, 2];
        let id = |display: &u32| *display;

        assert_eq!(select_capture_display(&displays, id, Some(2), true), Ok(&2));
        assert_eq!(
            select_capture_display(&displays, id, Some(3), true),
            Err(NATIVE_DISPLAY_UNAVAILABLE.to_string())
        );
        assert_eq!(
            select_capture_display(&displays, id, None, true),
            Err(NATIVE_DISPLAY_UNAVAILABLE.to_string())
        );
        assert_eq!(
            select_capture_display(&displays, id, Some(3), false),
            Ok(&1)
        );
    }

    #[test]
    fn a_bounded_take_needs_its_armed_screen_and_an_upload_session() {
        use super::{
            validate_bounded_take, AGENT_CAPTURE_NEEDS_UPLOAD, NATIVE_DISPLAY_UNAVAILABLE,
        };
        assert_eq!(
            validate_bounded_take(true, None, Some("https://clips.example")),
            Err(NATIVE_DISPLAY_UNAVAILABLE.to_string())
        );
        assert_eq!(
            validate_bounded_take(true, Some(2), None),
            Err(AGENT_CAPTURE_NEEDS_UPLOAD.to_string())
        );
        assert_eq!(
            validate_bounded_take(true, Some(2), Some("  ")),
            Err(AGENT_CAPTURE_NEEDS_UPLOAD.to_string())
        );
        assert_eq!(
            validate_bounded_take(true, Some(2), Some("https://clips.example")),
            Ok(())
        );
        assert_eq!(validate_bounded_take(false, None, None), Ok(()));
    }

    #[test]
    fn a_bounded_take_never_falls_back_from_a_missing_screen() {
        use super::{check_required_display, NATIVE_DISPLAY_UNAVAILABLE};
        assert_eq!(check_required_display(&[1, 2], 2), Ok(()));
        assert_eq!(
            check_required_display(&[1], 2),
            Err(NATIVE_DISPLAY_UNAVAILABLE.to_string())
        );
        assert_eq!(
            check_required_display(&[], 2),
            Err(NATIVE_DISPLAY_UNAVAILABLE.to_string())
        );
    }

    #[test]
    fn motion_capture_refuses_rich_tracks() {
        assert_eq!(
            validate_capture_request(NATIVE_MOTION_CAPTURE_FPS, true, false, false, false),
            Err(MOTION_CAPTURE_EXCLUDES_RICH_TRACKS.to_string())
        );
        assert_eq!(
            validate_capture_request(NATIVE_CAPTURE_FPS, true, false, false, false),
            Ok(())
        );
        assert_eq!(
            validate_capture_request(NATIVE_MOTION_CAPTURE_FPS, false, true, false, false),
            Ok(())
        );
    }

    #[test]
    fn agent_capture_refuses_a_selected_window() {
        assert_eq!(
            validate_capture_request(NATIVE_CAPTURE_FPS, false, true, true, false),
            Err(AGENT_CAPTURE_REFUSES_WINDOW.to_string())
        );
        assert_eq!(
            validate_capture_request(NATIVE_CAPTURE_FPS, false, false, true, false),
            Ok(())
        );
    }

    #[test]
    fn agent_capture_refuses_a_selected_region() {
        assert_eq!(
            validate_capture_request(NATIVE_MOTION_CAPTURE_FPS, false, true, false, true),
            Err(AGENT_CAPTURE_REFUSES_REGION.to_string())
        );
        assert_eq!(
            validate_capture_request(NATIVE_CAPTURE_FPS, false, false, false, true),
            Ok(())
        );
    }
}

#[derive(Clone, Serialize)]
struct RecorderAudioLevelPayload {
    level: f32,
    source: &'static str,
}

#[cfg(target_os = "macos")]
mod custom_capture;
#[cfg(target_os = "macos")]
pub(crate) use custom_capture::extract_mono_audio;
#[cfg(target_os = "macos")]
use custom_capture::{
    emit_capture_recorder_stop, prepare_clip_sink, start_audio_capture, start_camera_capture,
    start_custom_screencapturekit_backend_at, start_screen_capture, AudioCapture, CameraCapture,
    ClosedSegmentFile, CustomCaptureResume, CustomScreenCaptureWriter, PreparedClipSink,
    RichAudioTaps, ScreenCapture, SegmentFence,
};
#[cfg(target_os = "macos")]
mod live_upload;
#[cfg(target_os = "macos")]
pub(crate) use live_upload::ClipLiveUploadConfig;
#[cfg(target_os = "macos")]
use live_upload::{
    attach_live_uploader_to_session, cancel_clip_live_upload, finalize_clip_live_upload,
    start_clip_live_uploader, LiveUpload,
};
#[cfg(target_os = "macos")]
mod audio_track;
#[cfg(target_os = "macos")]
mod camera_track;
#[cfg(target_os = "macos")]
mod input_track;
#[cfg(target_os = "macos")]
mod rich_recording;
#[cfg(target_os = "macos")]
use rich_recording::{attach_rich_recording, RichRecording};
#[cfg(target_os = "macos")]
mod screen_track;
#[cfg(target_os = "macos")]
mod track_upload;
mod upload_sizing;
use upload_sizing::{
    avconvert_presets, encode_is_worth_uploading, kept_original_expired, max_long_edge,
    transcode_dimensions, transcode_h264_level, transcode_scale_filter, transcode_video_rate_kbps,
    TRANSCODE_AUDIO_BITRATE_KBPS, TRANSCODE_CRF,
};
const AVCONVERT_PATH: &str = "/usr/bin/avconvert";
const AVCONVERT_TIMEOUT: Duration = Duration::from_secs(5 * 60);
const FFMPEG_TIMEOUT: Duration = Duration::from_secs(8 * 60);
const FFMPEG_AUDIO_PROBE_TIMEOUT: Duration = Duration::from_secs(90);
/// Last-resort lookups for a system ffmpeg, used only when the bundled sidecar
/// is missing (a dev build run straight from `target/`, say).
///
/// These are a fallback, not the plan: the app ships its own ffmpeg. Before it
/// did, every Mac without Homebrew's ffmpeg — which is every Mac handed a DMG —
/// silently skipped audio normalization and uploaded raw ScreenCaptureKit mic
/// audio, which has no automatic gain, so voices landed 20+ dB below where they
/// should be.
const FFMPEG_CANDIDATE_PATHS: &[&str] = &[
    "ffmpeg",
    "/opt/homebrew/bin/ffmpeg",
    "/usr/local/bin/ffmpeg",
    "/opt/local/bin/ffmpeg",
];
/// Name of the ffmpeg sidecar declared as `externalBin` in `tauri.conf.json`.
/// Tauri strips the target triple and installs it beside the main executable,
/// so it is found relative to `current_exe`, not by an absolute path.
const FFMPEG_SIDECAR_NAME: &str = "ffmpeg";
const PENDING_UPLOADS_DIR: &str = "pending-recording-uploads";
const KEPT_UPLOADS_DIR: &str = "uploaded-recordings";
const CLIP_DRAFTS_DIR: &str = "Drafts";
const NATIVE_UPLOAD_RESTART_REQUIRED: &str = "native upload requires a one-time restart";
const NATIVE_UPLOAD_UNFENCED_RESTART_REQUIRED: &str =
    "native upload requires an unfenced one-time restart";
static NATIVE_RETRY_CLAIM_COUNTER: AtomicU64 = AtomicU64::new(1);
pub(crate) const DISK_SPACE_BLOCK_BYTES: u64 = 500 * 1024 * 1024;
const DISK_SPACE_WARN_BYTES: u64 = 2 * 1024 * 1024 * 1024;
const DISK_MONITOR_WARN_BYTES: u64 = 1024 * 1024 * 1024;
const DISK_MONITOR_CRITICAL_BYTES: u64 = 250 * 1024 * 1024;
const DISK_MONITOR_INTERVAL_SECS: u64 = 30;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum NativeUploadMode {
    Buffered,
    Streaming,
}

#[derive(Debug, Clone)]
struct NativeStreamingResume {
    bytes_received: u64,
    next_chunk_index: usize,
    attempt_id: Option<String>,
    upload_generation_id: Option<String>,
}

#[derive(Debug, Clone)]
enum NativeRetryUploadPlan {
    Resume(NativeStreamingResume),
    Restart {
        attempt_id: Option<String>,
        upload_generation_id: Option<String>,
    },
    Reconcile,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct NativeUploadResumeResponse {
    resumable: bool,
    #[serde(default)]
    recovery_enabled: bool,
    status: Option<String>,
    upload_mode: Option<String>,
    bytes_received: Option<u64>,
    next_chunk_index: Option<u64>,
    attempt_id: Option<String>,
    upload_generation_id: Option<String>,
    reason: Option<String>,
    retry_after_ms: Option<u64>,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct NativeUploadResetResponse {
    upload_mode: Option<String>,
    upload_generation_id: Option<String>,
}

impl NativeUploadResetResponse {
    fn mode(&self) -> NativeUploadMode {
        NativeUploadMode::from_option(self.upload_mode.clone())
    }
}

fn accept_native_retry_reset(
    reset: NativeUploadResetResponse,
    cancelled: bool,
) -> Result<NativeUploadResetResponse, String> {
    if cancelled {
        return Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string());
    }
    Ok(reset)
}

impl NativeUploadMode {
    pub(crate) fn from_option(value: Option<String>) -> Self {
        match value.as_deref() {
            Some("streaming") => Self::Streaming,
            _ => Self::Buffered,
        }
    }

    fn label(self) -> &'static str {
        match self {
            Self::Buffered => "buffered",
            Self::Streaming => "streaming",
        }
    }

    #[cfg(test)]
    fn from_reset_response(body: &str) -> Self {
        let value = serde_json::from_str::<serde_json::Value>(body).ok();
        let upload_mode = value
            .as_ref()
            .and_then(|value| value.get("uploadMode"))
            .and_then(serde_json::Value::as_str)
            .map(str::to_string);
        Self::from_option(upload_mode)
    }
}

#[cfg(test)]
mod native_upload_mode_tests {
    use super::NativeUploadMode;

    #[test]
    fn uses_streaming_mode_when_retry_session_was_recreated() {
        assert_eq!(
            NativeUploadMode::from_reset_response(r#"{"uploadMode":"streaming"}"#),
            NativeUploadMode::Streaming,
        );
        assert_eq!(
            NativeUploadMode::from_reset_response(r#"{"ok":true}"#),
            NativeUploadMode::Buffered,
        );
    }
}

#[cfg(test)]
mod pending_recording_file_name_tests {
    use super::pending_recording_file_stem;

    #[test]
    fn uses_a_clips_specific_pending_recording_prefix() {
        assert_eq!(
            pending_recording_file_stem("FxGL6zX7HWhU", 4242),
            "clips-pending-recording-FxGL6zX7HWhU-4242",
        );
    }
}

#[derive(Default)]
pub struct NativeFullscreenRecordingState {
    inner: Mutex<Option<NativeFullscreenSession>>,
    warm_generation: AtomicU64,
    camera_geometry_operation: Mutex<()>,
    camera_bubble_alignment: Mutex<Option<CameraBubbleAlignment>>,
    camera_bubble_capture_override: Mutex<Option<u64>>,
    camera_capture_restore_retry_generation: Mutex<Option<u64>>,
    camera_capture_restore_retry_epoch: AtomicU64,
    start_fence: Arc<Mutex<StartFence>>,
    take_teardowns: Mutex<TakeTeardowns>,
    watchdog_stops: Mutex<VecDeque<(String, WatchdogStop)>>,
}

#[cfg(target_os = "macos")]
const NATIVE_START_CANCELLED: &str = "Recording cancelled while starting.";
const NATIVE_OWNERSHIP_CHANGED: &str = "Native recording ownership changed";
const CANCELLED_START_MEMORY: usize = 16;
const WATCHDOG_STOP_MEMORY: usize = 8;
const WATCHDOG_STOP_WAIT: Duration = Duration::from_secs(5 * 60);

/// Takes being started, and the takes a named cancel has ended, so a start
/// that was already in flight can never install a cancelled take.
#[derive(Default)]
struct StartFence {
    in_flight: Vec<String>,
    cancelled: VecDeque<String>,
}

impl StartFence {
    fn cancel(&mut self, safe_id: &str) {
        if self.is_cancelled(safe_id) {
            return;
        }
        if self.cancelled.len() == CANCELLED_START_MEMORY {
            self.cancelled.pop_front();
        }
        self.cancelled.push_back(safe_id.to_string());
    }

    fn is_cancelled(&self, safe_id: &str) -> bool {
        self.cancelled.iter().any(|id| id == safe_id)
    }

    fn is_starting(&self, safe_id: Option<&str>) -> bool {
        self.in_flight
            .iter()
            .any(|id| safe_id.is_none_or(|expected| id == expected))
    }
}

fn lock_start_fence(fence: &Mutex<StartFence>) -> std::sync::MutexGuard<'_, StartFence> {
    fence.lock().unwrap_or_else(PoisonError::into_inner)
}

const NATIVE_TEARDOWN_UNCONFIRMED: &str = "Native recording teardown could not be confirmed";
const TAKE_TEARDOWN_WAIT: Duration = Duration::from_secs(15);

type TakeTeardownOutcome = tokio::sync::watch::Receiver<Option<Result<(), String>>>;
type TakeTeardownReport = tokio::sync::watch::Sender<Option<Result<(), String>>>;

/// The discards begun for named takes, so a repeated cancel for a take whose
/// session is already gone reports that discard's outcome instead of an
/// empty slot.
#[derive(Default)]
struct TakeTeardowns {
    takes: VecDeque<(String, TakeTeardownOutcome)>,
}

impl TakeTeardowns {
    fn begin(&mut self, safe_id: &str) -> TakeTeardownReport {
        let (report, outcome) = tokio::sync::watch::channel(None);
        self.takes.retain(|(id, _)| id != safe_id);
        if self.takes.len() == CANCELLED_START_MEMORY {
            self.takes.pop_front();
        }
        self.takes.push_back((safe_id.to_string(), outcome));
        report
    }

    fn outcome(&self, safe_id: &str) -> Option<TakeTeardownOutcome> {
        self.takes
            .iter()
            .find(|(id, _)| id == safe_id)
            .map(|(_, outcome)| outcome.clone())
    }
}

fn lock_take_teardowns(
    teardowns: &Mutex<TakeTeardowns>,
) -> std::sync::MutexGuard<'_, TakeTeardowns> {
    teardowns.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Waits, up to `timeout`, for `pending` to clear; false means it never did.
async fn wait_until_clear(pending: impl Fn() -> bool, timeout: Duration) -> bool {
    let deadline = Instant::now() + timeout;
    while pending() && Instant::now() < deadline {
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    !pending()
}

async fn await_take_teardown(mut outcome: TakeTeardownOutcome) -> Result<(), String> {
    match tokio::time::timeout(TAKE_TEARDOWN_WAIT, outcome.wait_for(Option::is_some)).await {
        Ok(Ok(result)) => result.clone().unwrap_or(Ok(())),
        Ok(Err(_)) => Err(format!(
            "{NATIVE_TEARDOWN_UNCONFIRMED}: the discard worker stopped without reporting."
        )),
        Err(_) => Err(format!(
            "{NATIVE_TEARDOWN_UNCONFIRMED}: the discard did not finish within {} seconds.",
            TAKE_TEARDOWN_WAIT.as_secs()
        )),
    }
}

#[cfg(target_os = "macos")]
struct StartInFlight {
    fence: Arc<Mutex<StartFence>>,
    safe_id: String,
}

#[cfg(target_os = "macos")]
impl StartInFlight {
    fn register(fence: &Arc<Mutex<StartFence>>, safe_id: String) -> Self {
        lock_start_fence(fence).in_flight.push(safe_id.clone());
        Self {
            fence: Arc::clone(fence),
            safe_id,
        }
    }
}

#[cfg(target_os = "macos")]
impl Drop for StartInFlight {
    fn drop(&mut self) {
        let mut fence = lock_start_fence(&self.fence);
        if let Some(index) = fence.in_flight.iter().position(|id| *id == self.safe_id) {
            fence.in_flight.swap_remove(index);
        }
    }
}

/// A duration watchdog's stop of a take, kept so the renderer's own stop of
/// that take returns the same outcome instead of an ownership error.
#[derive(Clone)]
enum WatchdogStop {
    Pending,
    Uploaded(Result<NativeFullscreenUploadResult, String>),
    Saved(Result<NativeFullscreenSaveResult, String>),
}

fn record_watchdog_stop(state: &NativeFullscreenRecordingState, safe_id: &str, stop: WatchdogStop) {
    let mut stops = state
        .watchdog_stops
        .lock()
        .unwrap_or_else(PoisonError::into_inner);
    stops.retain(|(id, _)| id != safe_id);
    if stops.len() == WATCHDOG_STOP_MEMORY {
        stops.pop_front();
    }
    stops.push_back((safe_id.to_string(), stop));
}

fn forget_watchdog_stop(state: &NativeFullscreenRecordingState, safe_id: &str) {
    state
        .watchdog_stops
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .retain(|(id, _)| id != safe_id);
}

async fn take_watchdog_stop(
    state: &NativeFullscreenRecordingState,
    safe_id: Option<&str>,
) -> Option<WatchdogStop> {
    let safe_id = safe_id?;
    let deadline = Instant::now() + WATCHDOG_STOP_WAIT;
    loop {
        {
            let mut stops = state
                .watchdog_stops
                .lock()
                .unwrap_or_else(PoisonError::into_inner);
            let index = stops.iter().position(|(id, _)| id == safe_id)?;
            if !matches!(stops[index].1, WatchdogStop::Pending) || Instant::now() >= deadline {
                return stops.remove(index).map(|(_, stop)| stop);
            }
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
}

#[derive(Clone, Copy)]
struct CameraBubbleAlignment {
    original_position: (i32, i32),
    aligned_position: (i32, i32),
    generation: u64,
}

fn camera_bubble_capture_bounds(
    target_position: (i32, i32),
    target_size: (u32, u32),
    bubble_size: (u32, u32),
    inset: i32,
) -> Option<((i32, i32), (i32, i32))> {
    let min_x = target_position.0 + inset;
    let min_y = target_position.1 + inset;
    let max_x = target_position.0 + target_size.0 as i32 - bubble_size.0 as i32 - inset;
    let max_y = target_position.1 + target_size.1 as i32 - bubble_size.1 as i32 - inset;
    (max_x >= min_x && max_y >= min_y).then_some(((min_x, min_y), (max_x, max_y)))
}

#[cfg(target_os = "macos")]
fn should_auto_align_camera_bubble(
    current_position: (i32, i32),
    previous_aligned_position: Option<(i32, i32)>,
    already_inside: bool,
) -> bool {
    !already_inside || previous_aligned_position == Some(current_position)
}

#[cfg(test)]
mod camera_bubble_alignment_tests {
    use super::camera_bubble_capture_bounds;

    #[test]
    fn places_the_bubble_inside_a_selected_monitor_with_a_negative_origin() {
        assert_eq!(
            camera_bubble_capture_bounds((-1920, 0), (1920, 1080), (200, 200), 12),
            Some(((-1908, 12), (-212, 868))),
        );
    }

    #[test]
    fn refuses_a_monitor_too_small_for_the_camera_bubble() {
        assert_eq!(
            camera_bubble_capture_bounds((0, 0), (220, 220), (200, 200), 12),
            None,
        );
    }
}

#[cfg(all(test, target_os = "macos"))]
mod camera_bubble_alignment_policy_tests {
    use super::should_auto_align_camera_bubble;

    #[test]
    fn reanchors_an_auto_aligned_bubble_inside_a_moved_window() {
        assert!(should_auto_align_camera_bubble(
            (120, 240),
            Some((120, 240)),
            true,
        ));
    }

    #[test]
    fn keeps_a_user_moved_bubble_inside_the_window() {
        assert!(!should_auto_align_camera_bubble(
            (132, 252),
            Some((120, 240)),
            true,
        ));
    }
}

#[derive(Clone, Copy, Debug, Deserialize)]
pub struct NativeCaptureRegion {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

struct NativeFullscreenSession {
    backend: Option<NativeFullscreenBackend>,
    path: PathBuf,
    mime_type: &'static str,
    started_at: Instant,
    started_at_ms: i64,
    start_uncertainty_ms: u64,
    width: Option<u32>,
    height: Option<u32>,
    segments: Vec<PathBuf>,
    pause_intervals: Vec<Range<Instant>>,
    current_segment_started_at: Instant,
    lost_segment_duration: Duration,
    lost_segment_count: u32,
    paused_at: Option<Instant>,
    pause_failure: Option<String>,
    finalizing: Option<Arc<SegmentFinalize>>,
    restart: RestartInfo,
    pending_recording_output: bool,
    custom_pipeline: bool,
    audio_cleanup_applied: bool,
    #[cfg(target_os = "macos")]
    live_upload: Option<LiveUpload>,
    had_live_upload: bool,
    /// Clips' rich recording tracks, kept only when the webview asked for them.
    #[cfg(target_os = "macos")]
    rich_recording: Option<RichRecording>,
    disk_monitor_stop: Option<Arc<AtomicBool>>,
}

impl NativeFullscreenSession {
    fn complete_pause(&mut self, paused_at: Instant, resumed_at: Instant) {
        self.pause_intervals.push(paused_at..resumed_at);
        self.paused_at = None;
    }

    fn paused_duration_until(&self, ended_at: Instant) -> Duration {
        // Stop may have captured its cutoff before the resume acquired or released the lock.
        self.pause_intervals
            .iter()
            .map(|pause| {
                pause
                    .end
                    .min(ended_at)
                    .saturating_duration_since(pause.start)
            })
            .sum()
    }
}

struct SegmentFinalize {
    stopped_at: Instant,
    stops_child: bool,
    outcome: Mutex<Option<Result<(), String>>>,
    done: Condvar,
}

impl SegmentFinalize {
    fn new(stops_child: bool, stopped_at: Instant) -> Self {
        Self {
            stopped_at,
            stops_child,
            outcome: Mutex::new(None),
            done: Condvar::new(),
        }
    }

    fn finish(&self, outcome: Result<(), String>) {
        self.outcome
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .get_or_insert(outcome);
        self.done.notify_all();
    }

    fn wait(&self) -> Result<(), String> {
        let mut outcome = self.outcome.lock().unwrap_or_else(PoisonError::into_inner);
        loop {
            if let Some(outcome) = outcome.as_ref() {
                return outcome.clone();
            }
            outcome = self
                .done
                .wait(outcome)
                .unwrap_or_else(PoisonError::into_inner);
        }
    }
}

#[derive(Clone)]
struct RestartInfo {
    safe_id: String,
    live_upload_enabled: bool,
    include_audio: bool,
    capture_system_audio: bool,
    include_camera_overlay: bool,
    alignment_generation: u64,
    mic_captured_in_file: bool,
    mic_device_id: Option<String>,
    mic_device_label: Option<String>,
    segment_counter: u32,
    target_display_id: Option<u32>,
    /// Set for a bounded take, which records only its armed display.
    require_target_display: bool,
    target_window_id: Option<u32>,
    target_window_dimensions: Option<(u32, u32)>,
    capture_region: Option<NativeCaptureRegion>,
    own_storage: bool,
    frame_rate: u32,
}

pub(crate) enum NativeFullscreenBackend {
    Screencapture {
        child: Child,
        output_path: PathBuf,
    },
    #[cfg(target_os = "macos")]
    ScreenCaptureKit {
        stream: Arc<Mutex<SCStream>>,
        recording: SCRecordingOutput,
        finish: Arc<RecordingFinish>,
        mic_ready: Option<Arc<AtomicBool>>,
        mic_sample_count: Option<Arc<AtomicU64>>,
        camera_tracker_shutdown: Option<Arc<AtomicBool>>,
    },
    #[cfg(target_os = "macos")]
    CustomScreenCaptureKit {
        stream: Arc<Mutex<SCStream>>,
        writer: CustomScreenCaptureWriter,
        mic_ready: Option<Arc<AtomicBool>>,
        recording_enabled: Arc<AtomicBool>,
        watchdog_shutdown: Arc<AtomicBool>,
        resume: CustomCaptureResume,
        clip_sink: Arc<Mutex<Option<custom_capture::ClipSinkSlot>>>,
        /// Live cadence control: an attached explicit Clip demands its rate here.
        cadence: custom_capture::CustomCaptureCadence,
    },
    /// Lets tests keep a segment save pending and control when its stream ended.
    #[cfg(test)]
    TestStream {
        ended_at: Option<Instant>,
        save: Option<std::sync::mpsc::Receiver<()>>,
    },
}

#[cfg(target_os = "macos")]
pub(crate) struct SharedClipSinkRequest {
    pub(crate) path: PathBuf,
    pub(crate) width: u32,
    pub(crate) height: u32,
    pub(crate) include_mic: bool,
    pub(crate) include_system_audio: bool,
    pub(crate) has_camera: bool,
    pub(crate) upload: ClipLiveUploadConfig,
}

#[cfg(target_os = "macos")]
pub(crate) struct SharedClipSinkResult {
    pub(crate) path: PathBuf,
    pub(crate) bytes: u64,
    pub(crate) verification_pending: bool,
    pub(crate) duration_ms: u64,
    pub(crate) width: u32,
    pub(crate) height: u32,
}

#[cfg(target_os = "macos")]
impl SharedClipSinkResult {
    pub(crate) fn into_native_upload_result(
        self,
        recording_id: String,
    ) -> NativeFullscreenUploadResult {
        NativeFullscreenUploadResult {
            recording_id,
            duration_ms: self.duration_ms as u128,
            width: Some(self.width),
            height: Some(self.height),
            bytes: self.bytes,
            verification_pending: self.verification_pending,
        }
    }
}

#[cfg(target_os = "macos")]
pub(crate) struct SharedClipSink {
    sink: PreparedClipSink,
    path: PathBuf,
    width: u32,
    height: u32,
    live_upload: Option<LiveUpload>,
    upload_reset: Option<ClipLiveUploadConfig>,
    /// Set while this Clip holds its cadence demand on the shared producer.
    cadence_demand: Option<ClipCadenceDemand>,
}

#[cfg(target_os = "macos")]
impl SharedClipSink {
    pub(crate) fn path(&self) -> &Path {
        &self.path
    }

    pub(crate) fn dimensions(&self) -> (u32, u32) {
        (self.width, self.height)
    }

    pub(crate) fn duration_ms(&self) -> u64 {
        self.sink.duration_ms()
    }

    pub(crate) fn activate(&mut self) -> Result<(), String> {
        self.sink.activate()?;
        Ok(())
    }

    pub(crate) fn pause(&self) -> Result<(), String> {
        self.sink.pause()
    }

    pub(crate) fn resume(&self) -> Result<(), String> {
        self.sink.resume()
    }

    /// Close the Clip's interval. Its cadence demand ends here too, so the
    /// producer returns to its passive rate as soon as the human Clip stops.
    pub(crate) fn deactivate(&mut self) {
        self.sink.deactivate();
        self.release_cadence();
    }

    pub(crate) fn uploaded_bytes_now(&self) -> Option<u64> {
        self.live_upload
            .as_ref()
            .map(|live| live.ctrl.uploaded_bytes.load(Ordering::SeqCst))
    }

    pub(crate) fn finalize_writer(&mut self) -> Result<SharedClipSinkResult, String> {
        self.release_cadence();
        if let Err(error) = self.sink.finalize() {
            if let Some(live) = self.live_upload.as_ref() {
                cancel_clip_live_upload(live);
            }
            return Err(error);
        }
        let bytes = std::fs::metadata(&self.path)
            .map(|metadata| metadata.len())
            .unwrap_or(0);
        if bytes == 0 {
            if let Some(live) = self.live_upload.as_ref() {
                cancel_clip_live_upload(live);
            }
            return Err("shared Clip writer produced an empty local artifact".into());
        }
        let logical_duration_ms = self.sink.duration_ms() as u128;
        let measured_duration_ms = match probe_local_media_duration_ms(&self.path) {
            Ok(duration_ms) => duration_ms,
            Err(error) => {
                if let Some(live) = self.live_upload.as_ref() {
                    cancel_clip_live_upload(live);
                }
                return Err(error);
            }
        };
        if !media_durations_materially_match(logical_duration_ms, measured_duration_ms) {
            if let Some(live) = self.live_upload.as_ref() {
                cancel_clip_live_upload(live);
            }
            return Err(format!(
                "Clip may be incomplete. The local media duration ({measured_duration_ms} ms) did not match the recorded duration ({logical_duration_ms} ms)."
            ));
        }
        Ok(SharedClipSinkResult {
            path: self.path.clone(),
            bytes,
            verification_pending: false,
            duration_ms: measured_duration_ms as u64,
            width: self.width,
            height: self.height,
        })
    }

    pub(crate) async fn finalize_upload(&mut self, duration_ms: u64) -> Result<bool, String> {
        match self.live_upload.take() {
            Some(live) => {
                let result = finalize_clip_live_upload(live, duration_ms).await?;
                Ok(result.verification_pending)
            }
            None => Ok(false),
        }
    }

    pub(crate) fn cancel_upload(&mut self) {
        if let Some(live) = self.live_upload.take() {
            cancel_clip_live_upload(&live);
        }
    }

    pub(crate) fn cancel(mut self) {
        self.release_cadence();
        if let Some(live) = self.live_upload.take() {
            cancel_clip_live_upload(&live);
        }
        self.sink.cancel();
        remove_recording_intent(&self.path);
    }

    pub(crate) async fn abandon_for_rewind_materialization(mut self) -> Result<(), String> {
        self.release_cadence();
        if let Some(live) = self.live_upload.take() {
            cancel_clip_live_upload(&live);
        }
        self.sink.cancel();
        remove_recording_intent(&self.path);
        if let Some(config) = self.upload_reset.take() {
            let Some((server_url, recording_id, auth_token, cookie)) = config.validated()? else {
                return Ok(());
            };
            reset_upload_chunks(
                &server_url,
                &recording_id,
                MP4_RECORDING_MIME_TYPE,
                None,
                None,
                &auth_token,
                &cookie,
            )
            .await?;
        }
        Ok(())
    }

    /// Idempotent: only the first call releases the demand. A sink dropped on
    /// any other path releases it with the field.
    fn release_cadence(&mut self) {
        self.cadence_demand.take();
    }
}

#[cfg(target_os = "macos")]
static NEXT_SHARED_CLIP_CADENCE_OWNER: AtomicU64 = AtomicU64::new(0);

/// One Clip's demand on the shared producer's cadence, owned from the moment
/// it is acquired. Dropping it releases the demand, so an early return or a
/// panic unwind during prepare can't strand the producer at the Clip's rate.
/// A failed release leaves the producer at the Clip's rate and logs why.
#[cfg(target_os = "macos")]
struct ClipCadenceDemand {
    cadence: custom_capture::CustomCaptureCadence,
    owner: String,
}

#[cfg(target_os = "macos")]
impl ClipCadenceDemand {
    fn acquire(
        cadence: &custom_capture::CustomCaptureCadence,
        frame_rate: u32,
    ) -> Result<Self, String> {
        let owner = format!(
            "rewind-human-clip-{}",
            NEXT_SHARED_CLIP_CADENCE_OWNER.fetch_add(1, Ordering::Relaxed)
        );
        cadence.acquire(&owner, frame_rate)?;
        Ok(Self {
            cadence: cadence.clone(),
            owner,
        })
    }
}

#[cfg(target_os = "macos")]
impl Drop for ClipCadenceDemand {
    fn drop(&mut self) {
        if let Err(error) = self.cadence.release(&self.owner) {
            crate::logfile::diagnostic(&format!(
                "[capture-profile] code=rewind-passive-cadence-restore-failed owner={} error={error}",
                self.owner
            ));
        }
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn prepare_shared_clip_sink(
    app: &AppHandle,
    backend: &NativeFullscreenBackend,
    request: SharedClipSinkRequest,
) -> Result<SharedClipSink, String> {
    let NativeFullscreenBackend::CustomScreenCaptureKit {
        clip_sink, cadence, ..
    } = backend
    else {
        return Err("shared Clip sinks require the active custom ScreenCaptureKit producer".into());
    };
    let clip_frame_rate = validated_clip_demand_frame_rate(REWIND_SHARED_CLIP_FPS)?;
    // Demand the Clip's rate first, before the uploader and writer are set
    // up, so ScreenCaptureKit has as long as possible to change rate before
    // the countdown ends and the first human action is captured. Every later
    // failure drops the demand, which releases it.
    let cadence_demand = ClipCadenceDemand::acquire(cadence, clip_frame_rate).map_err(|error| {
        format!("rewind-not-compatible: could not restore the Clip frame rate: {error}")
    })?;
    let has_audio = request.include_mic || request.include_system_audio;
    let upload_reset = request.upload.clone();
    let live_upload = start_clip_live_uploader(
        app,
        request.path.clone(),
        MP4_RECORDING_MIME_TYPE.to_string(),
        Some(request.width),
        Some(request.height),
        has_audio,
        request.has_camera,
        request.upload,
    )?;
    let sink = match prepare_clip_sink(
        Arc::clone(clip_sink),
        &request.path,
        request.width,
        request.height,
        request.include_mic,
        request.include_system_audio,
        crate::config::feature_config(app).voice_cleanup_enabled,
        clip_frame_rate,
    ) {
        Ok(sink) => sink,
        Err(error) => {
            drop(cadence_demand);
            if let Some(live) = live_upload.as_ref() {
                cancel_clip_live_upload(live);
            }
            return Err(error);
        }
    };
    Ok(SharedClipSink {
        sink,
        path: request.path,
        width: request.width,
        height: request.height,
        live_upload,
        upload_reset: Some(upload_reset),
        cadence_demand: Some(cadence_demand),
    })
}

impl NativeFullscreenBackend {
    /// Whether an explicit Clip holds a cadence demand on this producer.
    pub(crate) fn has_cadence_demand(&self) -> bool {
        match self {
            #[cfg(target_os = "macos")]
            Self::CustomScreenCaptureKit { cadence, .. } => cadence.has_demand(),
            _ => false,
        }
    }

    /// Retry a cadence change whose live update failed. A no-op unless the
    /// stream's applied rate differs from what its demand asks for.
    pub(crate) fn retry_unapplied_cadence(&self) -> Result<(), String> {
        match self {
            #[cfg(target_os = "macos")]
            Self::CustomScreenCaptureKit { cadence, .. } => {
                cadence.retry_unapplied_target().map(|_| ())
            }
            _ => Ok(()),
        }
    }
}

#[cfg(target_os = "macos")]
impl NativeFullscreenBackend {
    pub(crate) fn pause_capture_source(&self) -> Result<bool, String> {
        match self {
            Self::CustomScreenCaptureKit { resume, .. } => {
                resume.pause()?;
                Ok(true)
            }
            _ => Ok(false),
        }
    }

    pub(crate) fn request_fragment_fence(
        &self,
        next_path: PathBuf,
    ) -> Result<SegmentFence, String> {
        match self {
            Self::CustomScreenCaptureKit { writer, .. } => writer.request_fragment_fence(next_path),
            _ => Err("fragment fences are unsupported by this capture backend".into()),
        }
    }

    pub(crate) fn await_fragment_fence(
        fence: SegmentFence,
        timeout: Duration,
    ) -> Result<ClosedSegmentFile, String> {
        fence.wait(timeout)
    }
}

#[cfg(not(target_os = "macos"))]
impl NativeFullscreenBackend {
    pub(crate) fn pause_capture_source(&self) -> Result<bool, String> {
        Ok(false)
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn start_segmented_custom_screencapturekit_backend_at(
    app: &AppHandle,
    output_path: &Path,
    include_audio: bool,
    capture_system_audio: bool,
    mic_device_id: Option<&str>,
    mic_device_label: Option<&str>,
    target_display_id: Option<u32>,
    target_window_id: Option<u32>,
    target_window_dimensions: Option<(u32, u32)>,
    capture_region: Option<NativeCaptureRegion>,
    defer_recording_output: bool,
    profile: NativeCaptureProfile,
) -> Result<(NativeFullscreenBackend, Option<u32>, Option<u32>), String> {
    let started = start_custom_screencapturekit_backend_at(
        app,
        output_path,
        include_audio,
        capture_system_audio,
        None,
        false,
        0,
        mic_device_id,
        mic_device_label,
        target_display_id,
        target_window_id,
        target_window_dimensions,
        capture_region,
        // Rewind's byte budget is sized for the smaller picture, whatever
        // storage uploads go to.
        upload_sizing::HOSTED_MAX_LONG_EDGE,
        defer_recording_output,
        true,
        false,
        false,
        None,
        profile.fps(),
        false,
    )?;
    crate::logfile::diagnostic(&format!(
        "[capture-profile] applied={} fps={} writer_fps={} segmented=true",
        profile.name(),
        profile.fps(),
        profile.fps()
    ));
    Ok(started)
}

impl Drop for NativeFullscreenBackend {
    fn drop(&mut self) {
        match self {
            NativeFullscreenBackend::Screencapture { child, .. } => {
                if matches!(child.try_wait(), Ok(None)) {
                    let _ = child.kill();
                    let _ = child.wait();
                }
            }
            #[cfg(target_os = "macos")]
            NativeFullscreenBackend::CustomScreenCaptureKit {
                watchdog_shutdown, ..
            } => {
                watchdog_shutdown.store(true, Ordering::SeqCst);
            }
            #[cfg(target_os = "macos")]
            NativeFullscreenBackend::ScreenCaptureKit {
                camera_tracker_shutdown,
                ..
            } => {
                if let Some(shutdown) = camera_tracker_shutdown {
                    shutdown.store(true, Ordering::SeqCst);
                }
            }
            #[cfg(test)]
            NativeFullscreenBackend::TestStream { .. } => {}
        }
    }
}

#[cfg(target_os = "macos")]
pub(crate) struct RecordingFinish {
    state: Mutex<Option<Result<(), String>>>,
    cv: Condvar,
    started_at_ms: Mutex<Option<i64>>,
    /// Set when Clips stops the stream, or when the stream has ended by itself.
    ending: AtomicBool,
    /// When the stream ended by itself. Its recording stops growing there.
    ended_at: Mutex<Option<Instant>>,
}

#[cfg(target_os = "macos")]
impl RecordingFinish {
    fn new() -> Self {
        Self {
            state: Mutex::new(None),
            cv: Condvar::new(),
            started_at_ms: Mutex::new(None),
            ending: AtomicBool::new(false),
            ended_at: Mutex::new(None),
        }
    }

    fn note_stop_requested(&self) {
        self.ending.store(true, Ordering::SeqCst);
    }

    /// Whether a stream that just stopped was recording and ended by itself.
    /// True once, so one end stops the take once.
    fn note_stream_ended(&self) -> bool {
        let ended = self.started_at_ms().is_some() && !self.ending.swap(true, Ordering::SeqCst);
        if ended {
            *self.ended_at.lock().unwrap_or_else(PoisonError::into_inner) = Some(Instant::now());
        }
        ended
    }

    fn ended_at(&self) -> Option<Instant> {
        *self.ended_at.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn mark_started(&self) {
        let mut started = self
            .started_at_ms
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        started.get_or_insert_with(|| Utc::now().timestamp_millis());
    }

    fn started_at_ms(&self) -> Option<i64> {
        *self
            .started_at_ms
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
    }

    fn failure(&self) -> Option<String> {
        match &*self.state.lock().unwrap_or_else(PoisonError::into_inner) {
            Some(Err(error)) => Some(error.clone()),
            _ => None,
        }
    }

    fn signal(&self, outcome: Result<(), String>) {
        if let Ok(mut guard) = self.state.lock() {
            if guard.is_none() {
                *guard = Some(outcome);
                self.cv.notify_all();
            }
        }
    }

    fn wait(&self, timeout: Duration) -> Option<Result<(), String>> {
        let Ok(guard) = self.state.lock() else {
            return None;
        };
        let (guard, result) = self
            .cv
            .wait_timeout_while(guard, timeout, |state| state.is_none())
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        if result.timed_out() && guard.is_none() {
            return None;
        }
        (*guard).clone()
    }
}

#[cfg(target_os = "macos")]
struct FinishDelegate {
    finish: Arc<RecordingFinish>,
}

#[cfg(target_os = "macos")]
impl SCRecordingOutputDelegate for FinishDelegate {
    fn recording_did_start(&self) {
        self.finish.mark_started();
    }

    fn recording_did_fail(&self, error: String) {
        self.finish.signal(Err(error));
    }

    fn recording_did_finish(&self) {
        self.finish.signal(Ok(()));
    }
}

/// Ends the take when macOS ends its stream, such as when a person presses Stop
/// Sharing. The recording output closes its file there, so a take that ran on
/// would no longer match the file it saved.
#[cfg(target_os = "macos")]
struct StreamEndDelegate {
    app: AppHandle,
    recording_id: String,
    finish: Arc<RecordingFinish>,
}

#[cfg(target_os = "macos")]
impl StreamEndDelegate {
    fn stream_ended(&self, reason: &str) {
        if self.finish.note_stream_ended() {
            eprintln!(
                "[clips-tray] ScreenCaptureKit ended {} by itself; stopping the recording: {reason}",
                self.recording_id
            );
            emit_capture_recorder_stop(&self.app, Some(&self.recording_id));
        }
    }
}

#[cfg(target_os = "macos")]
impl SCStreamDelegateTrait for StreamEndDelegate {
    fn did_stop_with_error(&self, error: SCError) {
        self.stream_ended(&error.to_string());
    }

    fn stream_did_stop(&self, error: Option<String>) {
        self.stream_ended(error.as_deref().unwrap_or("no detail"));
    }
}

#[cfg(all(test, target_os = "macos"))]
mod recording_finish_tests {
    use super::RecordingFinish;

    #[test]
    fn a_stream_that_ends_by_itself_stops_the_take_once() {
        let finish = RecordingFinish::new();
        finish.mark_started();

        assert!(finish.note_stream_ended());
        assert!(!finish.note_stream_ended());
        assert!(finish.ended_at().is_some());
    }

    #[test]
    fn a_stream_clips_stopped_does_not_stop_the_take_again() {
        let finish = RecordingFinish::new();
        finish.mark_started();
        finish.note_stop_requested();

        assert!(!finish.note_stream_ended());
        assert!(finish.ended_at().is_none());
    }

    #[test]
    fn a_stream_that_ends_before_it_records_stops_nothing() {
        let finish = RecordingFinish::new();

        assert!(!finish.note_stream_ended());
    }
}

#[derive(Clone)]
struct PreparedRecordingFile {
    path: PathBuf,
    mime_type: String,
    bytes: u64,
    temporary: bool,
    locally_transcoded: bool,
}

pub(crate) fn format_mb(bytes: u64) -> String {
    format!("{:.1} MB", bytes as f64 / (1024.0 * 1024.0))
}

#[cfg(target_os = "macos")]
pub(crate) fn free_disk_bytes(path: &Path) -> Option<u64> {
    use std::ffi::CString;
    let c_path = CString::new(path.to_str()?).ok()?;
    let mut stat: libc::statvfs = unsafe { std::mem::zeroed() };
    if unsafe { libc::statvfs(c_path.as_ptr(), &mut stat) } == 0 {
        Some(stat.f_bavail as u64 * stat.f_frsize as u64)
    } else {
        None
    }
}

#[cfg(target_os = "macos")]
fn spawn_disk_monitor(app: AppHandle, recording_path: PathBuf) -> Arc<AtomicBool> {
    let check_path = recording_path
        .parent()
        .map(|p| p.to_path_buf())
        .unwrap_or(recording_path);
    let stop = Arc::new(AtomicBool::new(false));
    let stop_clone = Arc::clone(&stop);
    std::thread::spawn(move || {
        let tick_ms = 500u64;
        let ticks_per_check = (DISK_MONITOR_INTERVAL_SECS * 1000) / tick_ms;
        let mut ticks = ticks_per_check;
        let mut was_elevated = false;
        loop {
            std::thread::sleep(Duration::from_millis(tick_ms));
            if stop_clone.load(Ordering::Relaxed) {
                return;
            }
            ticks += 1;
            if ticks < ticks_per_check {
                continue;
            }
            ticks = 0;
            if let Some(free) = free_disk_bytes(&check_path) {
                let free_mb = free / (1024 * 1024);
                if free < DISK_MONITOR_CRITICAL_BYTES {
                    eprintln!(
                        "[clips-tray] disk space critical during recording: {} free",
                        format_mb(free)
                    );
                    let _ = app.emit(
                        "clips:disk-space-critical",
                        serde_json::json!({ "freeMb": free_mb }),
                    );
                    was_elevated = true;
                } else if free < DISK_MONITOR_WARN_BYTES {
                    eprintln!(
                        "[clips-tray] disk space low during recording: {} free",
                        format_mb(free)
                    );
                    let _ = app.emit(
                        "clips:disk-space-warning",
                        serde_json::json!({ "freeMb": free_mb }),
                    );
                    was_elevated = true;
                } else if was_elevated {
                    let _ = app.emit(
                        "clips:disk-space-ok",
                        serde_json::json!({ "freeMb": free_mb }),
                    );
                    was_elevated = false;
                }
            }
        }
    });
    stop
}

fn emit_native_upload_progress(
    app: &AppHandle,
    recording_id: &str,
    stage: &str,
    message: impl Into<String>,
    detail: Option<String>,
    progress: Option<f32>,
) {
    let _ = app.emit(
        "clips:native-upload-progress",
        serde_json::json!({
            "recordingId": recording_id,
            "stage": stage,
            "message": message.into(),
            "detail": detail,
            "progress": progress,
        }),
    );
}

fn clear_recording_active(app: &AppHandle) {
    let mut changed = false;
    if let Some(state) = app.try_state::<crate::state::RecordingActive>() {
        if let Ok(mut active) = state.0.lock() {
            if *active {
                *active = false;
                changed = true;
            }
        }
    }
    if changed {
        crate::tray::rebuild_tray_menu(app);
    }
}

static LAST_NATIVE_UPLOAD_FINISHED: OnceLock<Mutex<Option<NativeUploadFinishedPayload>>> =
    OnceLock::new();
static CLAIMED_NATIVE_UPLOAD_OPEN: OnceLock<Mutex<Option<String>>> = OnceLock::new();
static CANCELLED_NATIVE_UPLOAD_RETRIES: OnceLock<Mutex<BTreeSet<String>>> = OnceLock::new();
const NATIVE_UPLOAD_RETRY_CANCELLED: &str = "native recording upload retry cancelled";

fn last_native_upload_finished() -> &'static Mutex<Option<NativeUploadFinishedPayload>> {
    LAST_NATIVE_UPLOAD_FINISHED.get_or_init(|| Mutex::new(None))
}

fn claimed_native_upload_open() -> &'static Mutex<Option<String>> {
    CLAIMED_NATIVE_UPLOAD_OPEN.get_or_init(|| Mutex::new(None))
}

fn cancelled_native_upload_retries() -> &'static Mutex<BTreeSet<String>> {
    CANCELLED_NATIVE_UPLOAD_RETRIES.get_or_init(|| Mutex::new(BTreeSet::new()))
}

fn native_upload_retry_cancelled(recording_id: &str) -> bool {
    cancelled_native_upload_retries()
        .lock()
        .map(|cancelled| cancelled.contains(recording_id))
        .unwrap_or(true)
}

pub(crate) fn clear_native_upload_retry_cancelled(recording_id: &str) {
    if let Ok(mut cancelled) = cancelled_native_upload_retries().lock() {
        cancelled.remove(recording_id);
    }
}

fn take_native_upload_retry_cancelled(recording_id: &str) -> bool {
    cancelled_native_upload_retries()
        .lock()
        .map(|mut cancelled| cancelled.remove(recording_id))
        .unwrap_or(true)
}

async fn wait_for_native_upload_retry_cancel(recording_id: &str) {
    while !native_upload_retry_cancelled(recording_id) {
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
}

pub(crate) fn reset_native_upload_completion_state() {
    if let Ok(mut last) = last_native_upload_finished().lock() {
        *last = None;
    }
    if let Ok(mut claimed) = claimed_native_upload_open().lock() {
        *claimed = None;
    }
}

#[tauri::command]
pub fn native_fullscreen_take_upload_finished() -> Option<NativeUploadFinishedPayload> {
    last_native_upload_finished()
        .lock()
        .ok()
        .and_then(|mut last| last.take())
}

#[tauri::command]
pub fn native_fullscreen_claim_upload_open(recording_id: String) -> bool {
    let Ok(mut claimed) = claimed_native_upload_open().lock() else {
        return true;
    };
    if claimed.as_deref() == Some(recording_id.as_str()) {
        return false;
    }
    *claimed = Some(recording_id);
    true
}

pub(crate) fn emit_native_upload_finished(
    app: &AppHandle,
    server_url: &str,
    recording_id: &str,
    ok: bool,
    error: Option<String>,
    local_file_path: Option<&Path>,
) {
    clear_recording_active(app);
    let base = server_url.trim_end_matches('/');
    let payload = NativeUploadFinishedPayload {
        recording_id: recording_id.to_string(),
        ok,
        view_url: format!("{base}/r/{recording_id}"),
        error,
        local_file_path: local_file_path.map(|path| path.to_string_lossy().to_string()),
    };
    if let Ok(mut last) = last_native_upload_finished().lock() {
        *last = Some(payload.clone());
    }
    let _ = app.emit("clips:native-upload-finished", payload);
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SavedNativeRecording {
    recording_id: String,
    server_url: String,
    file_path: PathBuf,
    #[serde(default)]
    segment_paths: Vec<PathBuf>,
    mime_type: String,
    duration_ms: u128,
    width: Option<u32>,
    height: Option<u32>,
    bytes: u64,
    has_audio: bool,
    #[serde(default)]
    mic_captured: bool,
    #[serde(default)]
    system_audio_captured: bool,
    has_camera: bool,
    #[serde(default = "default_native_capture_frame_rate")]
    capture_frame_rate: u32,
    #[serde(default)]
    started_at_ms: Option<i64>,
    #[serde(default)]
    start_uncertainty_ms: Option<u64>,
    saved_at: String,
    last_attempt_at: Option<String>,
    last_error: Option<String>,
    retry_count: u32,
    #[serde(default)]
    retry_attempt_id: Option<String>,
    #[serde(default)]
    custom_pipeline: bool,
    #[serde(default)]
    audio_cleanup_applied: bool,
    #[serde(default)]
    corrupt: bool,
    #[serde(default)]
    own_storage: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct NativeRecordingIntent {
    recording_id: String,
    server_url: String,
    mime_type: String,
    width: Option<u32>,
    height: Option<u32>,
    has_audio: bool,
    mic_captured: bool,
    system_audio_captured: bool,
    has_camera: bool,
    #[serde(default = "default_native_capture_frame_rate")]
    capture_frame_rate: u32,
    #[serde(default)]
    started_at_ms: Option<i64>,
    #[serde(default)]
    start_uncertainty_ms: Option<u64>,
    custom_pipeline: bool,
    #[serde(default)]
    audio_cleanup_applied: bool,
    saved_at: String,
    #[serde(default)]
    own_storage: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingNativeRecording {
    recording_id: String,
    server_url: String,
    folder_path: String,
    duration_ms: u128,
    width: Option<u32>,
    height: Option<u32>,
    bytes: u64,
    has_audio: bool,
    has_camera: bool,
    saved_at: String,
    last_attempt_at: Option<String>,
    last_error: Option<String>,
    retry_count: u32,
    corrupt: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeOrphanedRecordingRecoveryResult {
    recovered: u32,
    skipped: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeFullscreenStartInfo {
    recording_id: String,
    width: Option<u32>,
    height: Option<u32>,
    frame_rate: u32,
    started_at_ms: i64,
    start_uncertainty_ms: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeWindowPickerSelection {
    window_id: u32,
    width: u32,
    height: u32,
}

#[cfg(target_os = "macos")]
#[derive(Default)]
struct WindowPickerRequests {
    next_id: AtomicU64,
    current: Mutex<Option<WindowPickerRequest>>,
}

#[cfg(target_os = "macos")]
struct WindowPickerRequest {
    attempt: Arc<WindowPickerAttempt>,
    cancel: Option<tokio::sync::oneshot::Sender<()>>,
}

#[cfg(target_os = "macos")]
struct WindowPickerAttempt {
    id: u64,
    started_at: Instant,
    cancelled: AtomicBool,
    live: AtomicBool,
    finished: tokio::sync::watch::Sender<Option<Result<(), String>>>,
}

#[cfg(target_os = "macos")]
impl WindowPickerAttempt {
    fn log(&self, stage: &str) {
        crate::logfile::diagnostic(&format!(
            "[window-picker] request={} elapsed_ms={} {stage}",
            self.id,
            self.started_at.elapsed().as_millis()
        ));
    }

    fn can_present(&self) -> bool {
        self.live.load(Ordering::SeqCst) && !self.cancelled.load(Ordering::SeqCst)
    }
}

#[cfg(target_os = "macos")]
impl WindowPickerRequests {
    fn start(
        &self,
    ) -> Result<(Arc<WindowPickerAttempt>, tokio::sync::oneshot::Receiver<()>), String> {
        let mut current = self.current.lock().map_err(|error| error.to_string())?;
        if current.is_some() {
            return Err("The macOS Window picker is already open.".to_string());
        }
        let attempt = Arc::new(WindowPickerAttempt {
            id: self.next_id.fetch_add(1, Ordering::SeqCst) + 1,
            started_at: Instant::now(),
            cancelled: AtomicBool::new(false),
            live: AtomicBool::new(true),
            finished: tokio::sync::watch::channel(None).0,
        });
        let (tx, rx) = tokio::sync::oneshot::channel();
        *current = Some(WindowPickerRequest {
            attempt: Arc::clone(&attempt),
            cancel: Some(tx),
        });
        Ok((attempt, rx))
    }

    fn cancel(&self) -> Result<Option<Arc<WindowPickerAttempt>>, String> {
        let cancelled = {
            let mut current = self.current.lock().map_err(|error| error.to_string())?;
            current.as_mut().map(|request| {
                request.attempt.cancelled.store(true, Ordering::SeqCst);
                (Arc::clone(&request.attempt), request.cancel.take())
            })
        };
        if let Some((attempt, tx)) = cancelled {
            if let Some(tx) = tx {
                attempt.log("cancellation requested");
                let _ = tx.send(());
            }
            return Ok(Some(attempt));
        }
        Ok(None)
    }

    fn finish(&self, id: u64) -> Result<(), String> {
        let mut current = self.current.lock().map_err(|error| error.to_string())?;
        if current
            .as_ref()
            .is_some_and(|request| request.attempt.id == id)
        {
            *current = None;
        }
        Ok(())
    }
}

#[cfg(target_os = "macos")]
fn window_picker_requests() -> &'static WindowPickerRequests {
    static REQUESTS: OnceLock<WindowPickerRequests> = OnceLock::new();
    REQUESTS.get_or_init(WindowPickerRequests::default)
}

#[cfg(target_os = "macos")]
fn queue_window_picker_main(task: impl FnOnce() + Send + 'static) {
    use std::ffi::c_void;
    extern "C" {
        static _dispatch_main_q: c_void;
        fn dispatch_async_f(
            queue: *const c_void,
            context: *mut c_void,
            work: extern "C" fn(*mut c_void),
        );
    }
    extern "C" fn run(context: *mut c_void) {
        // SAFETY: dispatch invokes this once with the Box allocated below.
        let task = unsafe { Box::from_raw(context.cast::<Box<dyn FnOnce() + Send>>()) };
        task();
    }
    let task: Box<Box<dyn FnOnce() + Send>> = Box::new(Box::new(task));
    // SAFETY: libdispatch owns the process main queue; the callback owns task.
    unsafe {
        dispatch_async_f(&raw const _dispatch_main_q, Box::into_raw(task).cast(), run);
    }
}

#[cfg(target_os = "macos")]
const WINDOW_PICKER_DISPATCH_TIMEOUT: Duration = Duration::from_secs(5);

#[cfg(target_os = "macos")]
async fn await_window_picker_main<T>(
    attempt: &WindowPickerAttempt,
    stage: &str,
    rx: tokio::sync::oneshot::Receiver<T>,
) -> Result<T, String> {
    tokio::time::timeout(WINDOW_PICKER_DISPATCH_TIMEOUT, rx)
        .await
        .map_err(|_| {
            attempt.log(&format!("{stage}: main queue timed out"));
            format!("The macOS Window picker main queue timed out during {stage}.")
        })?
        .map_err(|_| format!("The macOS Window picker main queue stopped during {stage}."))
}

#[cfg(target_os = "macos")]
struct WindowPickerStateGuard {
    attempt: Arc<WindowPickerAttempt>,
    dismissal_queued: bool,
    completion: Option<Result<(), String>>,
}

#[cfg(target_os = "macos")]
impl WindowPickerStateGuard {
    fn dismiss(&mut self) -> tokio::sync::oneshot::Receiver<()> {
        self.attempt.live.store(false, Ordering::SeqCst);
        self.dismissal_queued = true;
        let attempt = Arc::clone(&self.attempt);
        let (tx, rx) = tokio::sync::oneshot::channel();
        attempt.log("dismiss queued");
        queue_window_picker_main(move || {
            attempt.log("dismiss entered main queue");
            SCContentSharingPicker::set_active(false);
            attempt.log("dismiss completed");
            let _ = tx.send(());
        });
        rx
    }
}

#[cfg(target_os = "macos")]
impl Drop for WindowPickerStateGuard {
    fn drop(&mut self) {
        if !self.dismissal_queued {
            let _ = self.dismiss();
        }
        if let Err(error) = window_picker_requests().finish(self.attempt.id) {
            self.attempt.log(&format!("release failed: {error}"));
            self.completion = Some(Err(error));
        }
        self.attempt
            .finished
            .send_replace(Some(self.completion.take().unwrap_or_else(|| {
                Err(
                    "The macOS Window picker request ended before dismissal was acknowledged."
                        .to_string(),
                )
            })));
        self.attempt.log("request released");
    }
}

#[cfg(target_os = "macos")]
pub fn window_picker_active() -> bool {
    window_picker_requests()
        .current
        .lock()
        .expect("Window picker request state poisoned")
        .is_some()
}

#[cfg(not(target_os = "macos"))]
pub fn window_picker_active() -> bool {
    false
}

#[cfg(target_os = "macos")]
pub fn cancel_window_picker(_app: &AppHandle) {
    if let Err(error) = window_picker_requests().cancel() {
        crate::logfile::diagnostic(&format!("[window-picker] cancel failed: {error}"));
    }
}

#[cfg(not(target_os = "macos"))]
pub fn cancel_window_picker(_app: &AppHandle) {}

#[tauri::command]
pub async fn cancel_native_window_picker() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    if let Some(attempt) = window_picker_requests().cancel()? {
        let mut finished = attempt.finished.subscribe();
        let completion = tokio::time::timeout(
            WINDOW_PICKER_DISPATCH_TIMEOUT + Duration::from_secs(1),
            finished.wait_for(|value| value.is_some()),
        )
        .await
        .map_err(|_| "The macOS Window picker cancellation did not settle.".to_string())?
        .map_err(|_| "The macOS Window picker cancellation channel closed.".to_string())?;
        return completion
            .as_ref()
            .expect("wait_for requires completion")
            .clone();
    }
    Ok(())
}

#[cfg(target_os = "macos")]
async fn present_window_picker(
    attempt: Arc<WindowPickerAttempt>,
) -> Result<SCPickerOutcome, String> {
    let (config_tx, config_rx) = tokio::sync::oneshot::channel();
    let preparing = Arc::clone(&attempt);
    attempt.log("prepare queued");
    queue_window_picker_main(move || {
        if !preparing.can_present() {
            preparing.log("stale preparation skipped");
            return;
        }
        preparing.log("prepare entered main queue");
        SCContentSharingPicker::set_active(false);
        let mut config = SCContentSharingPickerConfiguration::default_from_system();
        config.set_allowed_picker_modes(&[SCContentSharingPickerMode::SingleWindow]);
        config.set_allows_changing_selected_content(false);
        config.set_excluded_bundle_ids(&["com.clips.tray"]);
        preparing.log("configuration ready");
        let _ = config_tx.send(config);
    });
    let config = await_window_picker_main(&attempt, "prepare", config_rx).await?;
    let (outcome_tx, outcome_rx) = tokio::sync::oneshot::channel();
    let callback_attempt = Arc::clone(&attempt);
    attempt.log("present queued in bridge");
    SCContentSharingPicker::show_using_style(
        &config,
        SCShareableContentStyle::Window,
        move |outcome| {
            callback_attempt.log(match &outcome {
                SCPickerOutcome::Picked(_) => "callback picked",
                SCPickerOutcome::Cancelled => "callback cancelled",
                SCPickerOutcome::Error(_) => "callback error",
            });
            if outcome_tx.send(outcome).is_err() {
                callback_attempt.log("late callback ignored");
            }
        },
    );
    let (present_tx, present_rx) = tokio::sync::oneshot::channel();
    let presented = Arc::clone(&attempt);
    queue_window_picker_main(move || {
        presented.log("presentation main-queue fence reached");
        let _ = present_tx.send(());
    });
    await_window_picker_main(&attempt, "present", present_rx).await?;
    outcome_rx
        .await
        .map_err(|_| "The macOS Window picker closed unexpectedly.".to_string())
}

#[cfg(target_os = "macos")]
fn window_is_on_screen(window_id: u32) -> bool {
    use core_foundation::array::CFArray;
    use core_foundation::base::{CFType, TCFType};
    use core_foundation::boolean::CFBoolean;
    use core_foundation::dictionary::CFDictionary;
    use core_foundation::string::CFString;
    use core_graphics::window::{kCGWindowListOptionIncludingWindow, CGWindowListCopyWindowInfo};

    unsafe {
        let raw = CGWindowListCopyWindowInfo(kCGWindowListOptionIncludingWindow, window_id);
        if raw.is_null() {
            return false;
        }
        let windows: CFArray<CFDictionary<CFString, CFType>> = TCFType::wrap_under_create_rule(raw);
        let key = CFString::from_static_string("kCGWindowIsOnscreen");
        windows.get(0).is_some_and(|window| {
            window
                .find(&key)
                .and_then(|value| value.downcast::<CFBoolean>())
                .is_some_and(bool::from)
        })
    }
}

#[cfg(target_os = "macos")]
const PICKED_WINDOW_SPACE_SWITCH_TIMEOUT: Duration = Duration::from_millis(1500);

/// Activates the picked window's app so macOS switches to its Space (e.g. a
/// full-screen app), then waits for the window to be on screen before the
/// countdown is presented on the active Space.
#[cfg(target_os = "macos")]
async fn bring_picked_window_forward(attempt: &WindowPickerAttempt, pid: i32, window_id: u32) {
    let (tx, rx) = tokio::sync::oneshot::channel();
    queue_window_picker_main(move || {
        use objc2::runtime::{AnyClass, AnyObject, Bool};

        let activate = || unsafe {
            let running = AnyClass::get(c"NSRunningApplication")?;
            let app: *mut AnyObject =
                objc2::msg_send![running, runningApplicationWithProcessIdentifier: pid];
            if app.is_null() {
                return None;
            }
            // NSApplicationActivateIgnoringOtherApps
            let ok: Bool = objc2::msg_send![app, activateWithOptions: 1usize << 1];
            if ok.as_bool() {
                return Some("activated");
            }
            // macOS 14+ cooperative activation refuses a background app
            // activating another one; a LaunchServices open is honored and
            // switches Spaces the way a Dock click does.
            let bundle_url: *mut AnyObject = objc2::msg_send![app, bundleURL];
            if bundle_url.is_null() {
                return None;
            }
            let workspace: *mut AnyObject =
                objc2::msg_send![AnyClass::get(c"NSWorkspace")?, sharedWorkspace];
            let config: *mut AnyObject = objc2::msg_send![
                AnyClass::get(c"NSWorkspaceOpenConfiguration")?,
                configuration
            ];
            if workspace.is_null() || config.is_null() {
                return None;
            }
            let _: () = objc2::msg_send![config, setActivates: Bool::YES];
            let _: () = objc2::msg_send![
                workspace,
                openApplicationAtURL: bundle_url,
                configuration: config,
                completionHandler: std::ptr::null::<AnyObject>()
            ];
            Some("opened")
        };
        let _ = tx.send(activate());
    });
    match await_window_picker_main(attempt, "activate owner", rx).await {
        Ok(Some(how)) => attempt.log(&format!("owner pid={pid} {how}")),
        Ok(None) => {
            attempt.log(&format!("owner pid={pid} could not be activated"));
            return;
        }
        Err(error) => {
            attempt.log(&format!("owner activation failed: {error}"));
            return;
        }
    }
    let deadline = Instant::now() + PICKED_WINDOW_SPACE_SWITCH_TIMEOUT;
    while !window_is_on_screen(window_id) {
        if Instant::now() >= deadline {
            attempt.log(&format!(
                "window={window_id} still off screen after owner activation"
            ));
            return;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    attempt.log(&format!(
        "window={window_id} on screen after owner activation"
    ));
}

#[tauri::command]
pub async fn show_window_picker(
    app: AppHandle,
) -> Result<Option<NativeWindowPickerSelection>, String> {
    #[cfg(not(target_os = "macos"))]
    {
        let _ = app;
        return Ok(None);
    }

    #[cfg(target_os = "macos")]
    {
        let (attempt, cancel_rx) = window_picker_requests().start().map_err(|error| {
            crate::logfile::diagnostic(&format!("[window-picker] request rejected: {error}"));
            error
        })?;
        let mut guard = WindowPickerStateGuard {
            attempt: Arc::clone(&attempt),
            dismissal_queued: false,
            completion: None,
        };
        attempt.log("request acquired");
        crate::state::SelectedRecordingWindow::set(&app, None);
        let outcome = tokio::select! {
            biased;
            _ = cancel_rx => Ok(SCPickerOutcome::Cancelled),
            outcome = async {
                attempt.log("arming Escape");
                tokio::time::timeout(
                    WINDOW_PICKER_DISPATCH_TIMEOUT,
                    crate::shortcuts::arm_window_picker_escape(&app),
                ).await.map_err(|_| "The macOS Window picker Escape registration timed out.".to_string())??;
                attempt.log("Escape armed");
                present_window_picker(Arc::clone(&attempt)).await
            } => outcome,
        };

        let dismissal = guard.dismiss();
        let completion = await_window_picker_main(&attempt, "dismiss", dismissal).await;
        guard.completion = Some(completion.clone());
        completion?;
        let outcome = outcome.map_err(|error| {
            attempt.log(&format!("failed: {error}"));
            error
        })?;
        if attempt.cancelled.load(Ordering::SeqCst) {
            attempt.log("returning Escape cancellation");
            return Ok(None);
        }
        let (window, (width, height)) = match outcome {
            SCPickerOutcome::Cancelled => {
                attempt.log("returning picker cancellation");
                return Ok(None);
            }
            SCPickerOutcome::Error(error) => {
                attempt.log(&format!("picker failed: {error}"));
                return Err(error);
            }
            SCPickerOutcome::Picked(result) => {
                let windows = result.windows();
                attempt.log(&format!("result windows={}", windows.len()));
                let Some(window) = windows.into_iter().last() else {
                    return Err("The selected window is no longer available.".to_string());
                };
                (window, result.pixel_size())
            }
        };
        if window.window_id() == 0 || width == 0 || height == 0 {
            return Err("The selected window has no capturable content.".to_string());
        }
        let selection = crate::state::RecordingWindowSelection {
            window_id: window.window_id(),
            width,
            height,
        };
        let owner_pid = window
            .owning_application()
            .map(|application| application.process_id());
        // SCWindow frames are in points, so the point-space lookup uses scale 1.
        let frame = window.frame();
        let display_id = cg_display_id_at_physical_point(
            frame.x + frame.width / 2.0,
            frame.y + frame.height / 2.0,
            1.0,
        );
        attempt.log(&format!(
            "returning selection window={} width={} height={} owner_pid={owner_pid:?} display={display_id:?}",
            selection.window_id, selection.width, selection.height
        ));
        crate::state::SelectedRecordingWindow::set(&app, Some(selection));
        // Countdown and pill overlays join every Space and size to this display;
        // without both steps they render on whatever Space and monitor Clips was
        // opened from, not where the picked window lives.
        crate::state::SelectedRecordingDisplay::set(&app, display_id);
        if let Some(pid) = owner_pid {
            bring_picked_window_forward(&attempt, pid, selection.window_id).await;
        }
        Ok(Some(NativeWindowPickerSelection {
            window_id: selection.window_id,
            width: selection.width,
            height: selection.height,
        }))
    }
}

#[cfg(all(test, target_os = "macos"))]
mod window_picker_tests {
    use super::*;

    #[test]
    fn overlapping_request_cannot_replace_observer_or_cancel_sender() {
        let requests = WindowPickerRequests::default();
        let (first, mut cancelled) = requests.start().unwrap();
        assert!(requests.start().is_err());
        assert_eq!(requests.cancel().unwrap().unwrap().id, first.id);
        assert!(cancelled.try_recv().is_ok());
        assert!(
            requests.start().is_err(),
            "cancellation still owns dismissal"
        );
        requests.finish(first.id).unwrap();
        assert!(requests.start().is_ok());
    }

    #[test]
    fn cancellation_before_queued_preparation_prevents_presentation() {
        let requests = WindowPickerRequests::default();
        let (attempt, _cancelled) = requests.start().unwrap();
        let queued_preparation = Arc::clone(&attempt);
        requests.cancel().unwrap();
        assert!(!queued_preparation.can_present());
    }

    #[test]
    fn abandoned_preparation_cannot_run_after_request_is_released() {
        let requests = WindowPickerRequests::default();
        let (attempt, _cancelled) = requests.start().unwrap();
        attempt.live.store(false, Ordering::SeqCst);
        requests.finish(attempt.id).unwrap();
        let (next, _cancelled) = requests.start().unwrap();
        assert!(!attempt.can_present());
        assert!(next.can_present());
    }

    #[test]
    fn late_release_cannot_clear_new_request() {
        let requests = WindowPickerRequests::default();
        let (first, _cancelled) = requests.start().unwrap();
        requests.finish(first.id).unwrap();
        let (next, mut cancelled) = requests.start().unwrap();
        requests.finish(first.id).unwrap();
        assert_eq!(requests.cancel().unwrap().unwrap().id, next.id);
        assert!(cancelled.try_recv().is_ok());
    }

    #[test]
    fn repeated_cancellation_joins_same_request_until_dismissal() {
        let requests = WindowPickerRequests::default();
        let (attempt, mut cancelled) = requests.start().unwrap();
        requests.cancel().unwrap();
        assert!(cancelled.try_recv().is_ok());
        assert_eq!(requests.cancel().unwrap().unwrap().id, attempt.id);
        assert!(attempt.cancelled.load(Ordering::SeqCst));
        assert!(requests.start().is_err());
    }

    #[tokio::test]
    async fn cancellation_waiter_observes_completion_even_if_subscribed_late() {
        let requests = WindowPickerRequests::default();
        let (attempt, _cancelled) = requests.start().unwrap();
        requests.cancel().unwrap();
        requests.finish(attempt.id).unwrap();
        attempt.finished.send_replace(Some(Ok(())));
        let mut finished = attempt.finished.subscribe();
        assert_eq!(
            *finished.wait_for(|value| value.is_some()).await.unwrap(),
            Some(Ok(()))
        );
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeFullscreenUploadResult {
    pub(crate) recording_id: String,
    pub(crate) duration_ms: u128,
    pub(crate) width: Option<u32>,
    pub(crate) height: Option<u32>,
    pub(crate) bytes: u64,
    pub(crate) verification_pending: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NativeUploadFinishedPayload {
    recording_id: String,
    ok: bool,
    view_url: String,
    error: Option<String>,
    local_file_path: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeLocalRecordingFile {
    role: String,
    path: String,
    file_name: String,
    mime_type: String,
    bytes: u64,
    duration_ms: u128,
    width: Option<u32>,
    height: Option<u32>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeFullscreenSaveResult {
    recording_id: String,
    folder_path: String,
    file: NativeLocalRecordingFile,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct NativeMediaSlice {
    pub path: PathBuf,
    pub system_audio_path: Option<PathBuf>,
    pub microphone_path: Option<PathBuf>,
    pub start_ms: u64,
    pub end_ms: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum NativeAudioSelection {
    None,
    System,
    Microphone,
    MixBoth,
}

#[derive(Clone, Debug)]
pub(crate) struct FinalizedNativeArtifact {
    pub path: PathBuf,
    pub mime_type: &'static str,
    pub duration_ms: u128,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub mic_captured: bool,
    pub system_audio_captured: bool,
    pub has_camera: bool,
    pub custom_pipeline: bool,
    pub audio_cleanup_applied: bool,
    pub capture_frame_rate: u32,
    pub started_at_ms: Option<i64>,
    pub start_uncertainty_ms: Option<u64>,
    pub own_storage: bool,
}

impl FinalizedNativeArtifact {
    fn from_session(session: &NativeFullscreenSession, duration_ms: u128) -> Self {
        Self {
            path: session.path.clone(),
            mime_type: session.mime_type,
            duration_ms,
            width: session.width,
            height: session.height,
            mic_captured: session.restart.mic_captured_in_file,
            system_audio_captured: session.restart.capture_system_audio,
            has_camera: false,
            custom_pipeline: session.custom_pipeline,
            audio_cleanup_applied: session.audio_cleanup_applied,
            capture_frame_rate: session.restart.frame_rate,
            started_at_ms: Some(session.started_at_ms),
            start_uncertainty_ms: Some(session.start_uncertainty_ms),
            own_storage: session.restart.own_storage,
        }
    }

    pub(crate) fn rewind_mp4(
        path: PathBuf,
        duration_ms: u128,
        width: Option<u32>,
        height: Option<u32>,
        mic_captured: bool,
        system_audio_captured: bool,
    ) -> Self {
        Self {
            path,
            mime_type: MP4_RECORDING_MIME_TYPE,
            duration_ms,
            width,
            height,
            mic_captured,
            system_audio_captured,
            has_camera: false,
            custom_pipeline: true,
            audio_cleanup_applied: false,
            capture_frame_rate: NATIVE_CAPTURE_FPS,
            started_at_ms: None,
            start_uncertainty_ms: None,
            own_storage: false,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct PlannedNativeSlice {
    path: PathBuf,
    start_ms: u64,
    end_ms: u64,
}

pub(crate) fn plan_native_media_slices(
    slices: &[NativeMediaSlice],
    source_durations_ms: &[u64],
) -> Result<Vec<PlannedNativeSlice>, String> {
    if slices.is_empty() || slices.len() != source_durations_ms.len() {
        return Err("media slice plan requires one non-empty duration per slice".into());
    }
    let mut planned = Vec::with_capacity(slices.len());
    let mut expected_start = None;
    for (slice, duration_ms) in slices.iter().zip(source_durations_ms) {
        if slice.path.as_os_str().is_empty() || *duration_ms == 0 {
            return Err("media slice has a missing or empty source".into());
        }
        if slice.start_ms >= slice.end_ms || slice.end_ms > *duration_ms {
            return Err("media slice range is invalid or exceeds its source".into());
        }
        if let Some(expected) = expected_start {
            if slice.start_ms != expected {
                return Err("media slice plan contains a coverage gap or overlap".into());
            }
        }
        expected_start = Some(slice.end_ms);
        planned.push(PlannedNativeSlice {
            path: slice.path.clone(),
            start_ms: slice.start_ms,
            end_ms: slice.end_ms,
        });
    }
    Ok(planned)
}

impl From<&SavedNativeRecording> for PendingNativeRecording {
    fn from(saved: &SavedNativeRecording) -> Self {
        Self {
            recording_id: saved.recording_id.clone(),
            server_url: saved.server_url.clone(),
            folder_path: saved
                .file_path
                .parent()
                .map(|path| path.to_string_lossy().to_string())
                .unwrap_or_default(),
            duration_ms: saved.duration_ms,
            width: saved.width,
            height: saved.height,
            bytes: saved.bytes,
            has_audio: saved.has_audio,
            has_camera: saved.has_camera,
            saved_at: saved.saved_at.clone(),
            last_attempt_at: saved.last_attempt_at.clone(),
            last_error: saved.last_error.clone(),
            retry_count: saved.retry_count,
            corrupt: saved.corrupt,
        }
    }
}

#[tauri::command]
pub async fn native_fullscreen_recording_available() -> Result<bool, String> {
    #[cfg(target_os = "macos")]
    {
        Ok(std::path::Path::new("/usr/sbin/screencapture").exists())
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(false)
    }
}

#[cfg(target_os = "macos")]
const MIC_WARM_TIMEOUT_MS: u64 = 250;

#[cfg(target_os = "macos")]
fn display_for_window<'a>(
    displays: &'a [SCDisplay],
    window_frame: CGRect,
) -> Option<&'a SCDisplay> {
    displays
        .iter()
        .filter_map(|display| {
            let frame = display.frame();
            let width = (window_frame.x + window_frame.width).min(frame.x + frame.width)
                - window_frame.x.max(frame.x);
            let height = (window_frame.y + window_frame.height).min(frame.y + frame.height)
                - window_frame.y.max(frame.y);
            let intersection = width.max(0.0) * height.max(0.0);
            (intersection > 0.0).then_some((intersection, display))
        })
        .max_by(|left, right| left.0.total_cmp(&right.0))
        .map(|(_, display)| display)
}

#[cfg(target_os = "macos")]
fn display_local_capture_rect(
    window_frame: CGRect,
    display_frame: CGRect,
) -> Result<CGRect, String> {
    let x = window_frame.x.max(display_frame.x);
    let y = window_frame.y.max(display_frame.y);
    let right = (window_frame.x + window_frame.width).min(display_frame.x + display_frame.width);
    let bottom = (window_frame.y + window_frame.height).min(display_frame.y + display_frame.height);
    let width = right - x;
    let height = bottom - y;
    if width < 2.0 || height < 2.0 {
        return Err("The selected window is no longer visible on a display.".to_string());
    }
    Ok(CGRect::new(
        x - display_frame.x,
        y - display_frame.y,
        width,
        height,
    ))
}

#[cfg(target_os = "macos")]
fn window_capture_rect(window_frame: CGRect, display_frame: CGRect) -> Result<CGRect, String> {
    let capture_rect = display_local_capture_rect(window_frame, display_frame)?;
    if (capture_rect.width - window_frame.width).abs() > 1.0
        || (capture_rect.height - window_frame.height).abs() > 1.0
    {
        return Err(
            "The selected window must fit on one display to include the Clips camera.".into(),
        );
    }
    Ok(capture_rect)
}

#[cfg(target_os = "macos")]
#[derive(Clone, Copy)]
struct SelectedWindowCaptureGeometry {
    display_id: u32,
    window_frame: CGRect,
    source_rect: CGRect,
}

#[cfg(target_os = "macos")]
fn selected_window_geometry_matches(
    left: SelectedWindowCaptureGeometry,
    right: SelectedWindowCaptureGeometry,
) -> bool {
    left.display_id == right.display_id
        && capture_rects_match(left.window_frame, right.window_frame)
        && capture_rects_match(left.source_rect, right.source_rect)
}

#[cfg(all(test, target_os = "macos"))]
mod camera_overlay_capture_rect_tests {
    use super::*;

    #[test]
    fn capture_rect_is_relative_to_a_display_with_a_negative_origin() {
        let window = CGRect::new(-1200.0, 80.0, 600.0, 400.0);
        let display = CGRect::new(-1440.0, 0.0, 1440.0, 900.0);
        let capture = window_capture_rect(window, display).unwrap();

        assert_eq!((capture.x, capture.y), (240.0, 80.0));
        assert_eq!((capture.width, capture.height), (600.0, 400.0));
    }

    #[test]
    fn capture_rejects_a_window_spanning_displays() {
        let window = CGRect::new(1200.0, 80.0, 600.0, 400.0);
        let display = CGRect::new(0.0, 0.0, 1440.0, 900.0);

        assert!(window_capture_rect(window, display).is_err());
    }

    #[test]
    fn capture_rect_comparison_detects_window_movement() {
        let original = CGRect::new(120.0, 80.0, 600.0, 400.0);
        let moved = CGRect::new(121.0, 80.0, 600.0, 400.0);

        assert!(!capture_rects_match(original, moved));
    }

    #[test]
    fn capture_rect_comparison_ignores_subpixel_jitter() {
        let original = CGRect::new(120.0, 80.0, 600.0, 400.0);
        let jittered = CGRect::new(120.25, 79.75, 600.0, 400.0);

        assert!(capture_rects_match(original, jittered));
    }

    #[test]
    fn geometry_comparison_detects_display_change_with_same_local_crop() {
        let source_rect = CGRect::new(120.0, 80.0, 600.0, 400.0);
        let first = SelectedWindowCaptureGeometry {
            display_id: 1,
            window_frame: source_rect,
            source_rect,
        };
        let second = SelectedWindowCaptureGeometry {
            display_id: 2,
            ..first
        };

        assert!(!selected_window_geometry_matches(first, second));
    }
}

#[cfg(target_os = "macos")]
fn clips_camera_window(content: &SCShareableContent) -> Option<SCWindow> {
    let process_id = i32::try_from(std::process::id()).ok()?;
    content.windows().into_iter().find(|window| {
        window.is_on_screen()
            && window.title().as_deref() == Some(crate::clips::BUBBLE_WINDOW_TITLE)
            && window
                .owning_application()
                .is_some_and(|application| application.process_id() == process_id)
    })
}

#[cfg(target_os = "macos")]
fn selected_window_capture_filter(
    content: &SCShareableContent,
    window: &SCWindow,
    include_camera_overlay: bool,
) -> Result<(SCContentFilter, Option<SelectedWindowCaptureGeometry>), String> {
    if !include_camera_overlay {
        return Ok((SCContentFilter::create().with_window(window).build(), None));
    }

    let bubble = clips_camera_window(content)
        .ok_or_else(|| "The Clips camera preview is unavailable for this recording.".to_string())?;
    let window_frame = window.frame();
    let bubble_frame = bubble.frame();
    let bubble_inside_window = bubble_frame.x >= window_frame.x
        && bubble_frame.y >= window_frame.y
        && bubble_frame.x + bubble_frame.width <= window_frame.x + window_frame.width
        && bubble_frame.y + bubble_frame.height <= window_frame.y + window_frame.height;
    if !bubble_inside_window {
        return Err("The Clips camera could not be positioned over the selected window.".into());
    }

    let displays = content.displays();
    let display = display_for_window(&displays, window_frame)
        .ok_or_else(|| "The selected window is no longer visible on a display.".to_string())?;
    let source_rect = window_capture_rect(window_frame, display.frame())?;
    let filter = SCContentFilter::create()
        .with_display(display)
        .with_including_windows(&[window, &bubble])
        .with_content_rect(source_rect)
        .build();
    Ok((
        filter,
        Some(SelectedWindowCaptureGeometry {
            display_id: display.display_id(),
            window_frame,
            source_rect,
        }),
    ))
}

#[cfg(target_os = "macos")]
fn capture_rects_match(left: CGRect, right: CGRect) -> bool {
    const TOLERANCE: f64 = 0.5;
    (left.x - right.x).abs() < TOLERANCE
        && (left.y - right.y).abs() < TOLERANCE
        && (left.width - right.width).abs() < TOLERANCE
        && (left.height - right.height).abs() < TOLERANCE
}

#[cfg(target_os = "macos")]
fn refresh_selected_window_camera_capture(
    app: &AppHandle,
    stream: &Arc<Mutex<SCStream>>,
    configuration: &Arc<Mutex<SCStreamConfiguration>>,
    target_window_id: u32,
    generation: u64,
    can_refresh: impl Fn() -> bool,
    last_geometry: &mut Option<SelectedWindowCaptureGeometry>,
) -> Result<bool, String> {
    let content = SCShareableContent::get()
        .map_err(|error| format!("shareable content lookup failed: {error:?}"))?;
    let state = app.state::<NativeFullscreenRecordingState>();
    let stream = stream
        .lock()
        .map_err(|error| format!("capture stream lock failed: {error}"))?;
    let mut configuration = configuration
        .lock()
        .map_err(|error| format!("capture configuration lock failed: {error}"))?;
    let _geometry_operation = state
        .camera_geometry_operation
        .lock()
        .map_err(|error| format!("camera geometry lock failed: {error}"))?;
    if !can_refresh() {
        return Ok(false);
    }
    if let Err(error) = align_camera_bubble_to_selected_window_inner(
        app,
        &state,
        target_window_id,
        generation,
        &can_refresh,
        false,
        content,
    ) {
        if !can_refresh() {
            return Ok(false);
        }
        return Err(error);
    }
    if !can_refresh() {
        return Ok(false);
    }

    let content = SCShareableContent::get()
        .map_err(|error| format!("shareable content lookup failed: {error:?}"))?;
    if !can_refresh() {
        return Ok(false);
    }

    let target = content
        .windows()
        .into_iter()
        .find(|window| window.window_id() == target_window_id)
        .ok_or_else(|| "The selected window is no longer available.".to_string())?;
    let (filter, geometry) = selected_window_capture_filter(&content, &target, true)?;
    let geometry =
        geometry.ok_or_else(|| "The selected-window camera crop is unavailable.".to_string())?;

    let previous_rect = configuration.source_rect();
    if last_geometry.is_some_and(|previous| selected_window_geometry_matches(previous, geometry))
        && capture_rects_match(previous_rect, geometry.source_rect)
    {
        return Ok(true);
    }

    if !can_refresh() {
        return Ok(false);
    }
    configuration.set_source_rect(geometry.source_rect);
    if let Err(error) = stream.update_configuration(&configuration) {
        configuration.set_source_rect(previous_rect);
        *last_geometry = None;
        let rollback = stream.update_configuration(&configuration);
        let rollback_detail = rollback
            .err()
            .map(|rollback_error| {
                format!("; restoring the previous crop also failed: {rollback_error:?}")
            })
            .unwrap_or_default();
        return Err(format!(
            "update selected-window camera crop failed: {error:?}{rollback_detail}"
        ));
    }
    if let Err(error) = stream.update_content_filter(&filter) {
        configuration.set_source_rect(previous_rect);
        *last_geometry = None;
        let rollback = stream.update_configuration(&configuration);
        let rollback_detail = rollback
            .err()
            .map(|rollback_error| {
                format!("; restoring the previous crop also failed: {rollback_error:?}")
            })
            .unwrap_or_default();
        return Err(format!(
            "update selected-window camera filter failed: {error:?}{rollback_detail}"
        ));
    }
    *last_geometry = Some(geometry);
    Ok(true)
}

fn should_track_selected_window_camera_capture(
    include_camera_overlay: bool,
    target_window_id: Option<u32>,
    defer_recording_output: bool,
) -> bool {
    include_camera_overlay && target_window_id.is_some() && !defer_recording_output
}

#[cfg(target_os = "macos")]
fn spawn_selected_window_camera_capture_tracker(
    app: AppHandle,
    stream: Arc<Mutex<SCStream>>,
    configuration: Arc<Mutex<SCStreamConfiguration>>,
    recording_id: String,
    target_window_id: u32,
    generation: u64,
    shutdown: Arc<AtomicBool>,
    initial_geometry: Option<SelectedWindowCaptureGeometry>,
) {
    std::thread::spawn(move || {
        let mut last_error: Option<String> = None;
        let mut consecutive_geometry_errors = 0;
        let mut last_geometry = initial_geometry;
        while !shutdown.load(Ordering::SeqCst) {
            std::thread::sleep(CAMERA_WINDOW_TRACKER_INTERVAL);
            if shutdown.load(Ordering::SeqCst) {
                return;
            }
            match refresh_selected_window_camera_capture(
                &app,
                &stream,
                &configuration,
                target_window_id,
                generation,
                || !shutdown.load(Ordering::SeqCst),
                &mut last_geometry,
            ) {
                Ok(true) => {
                    last_error = None;
                    consecutive_geometry_errors = 0;
                }
                Ok(false) => return,
                Err(error) if last_error.as_ref() != Some(&error) => {
                    eprintln!(
                        "[clips-tray] selected-window camera geometry refresh failed: {error}"
                    );
                    last_error = Some(error);
                    consecutive_geometry_errors += 1;
                }
                Err(_) => consecutive_geometry_errors += 1,
            }
            if consecutive_geometry_errors >= 5 {
                eprintln!(
                    "[clips-tray] selected-window camera geometry did not recover after {consecutive_geometry_errors} attempts; stopping the recording"
                );
                if shutdown.load(Ordering::SeqCst)
                    || shutdown
                        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
                        .is_err()
                {
                    return;
                }
                let _ = app.emit(
                    "clips:recorder-stop",
                    serde_json::json!({ "recordingId": recording_id }),
                );
                return;
            }
        }
    });
}

#[cfg(target_os = "macos")]
fn monitor_geometry_for_display_id(
    app: &AppHandle,
    display_id: u32,
) -> Option<(i32, i32, u32, u32, f64)> {
    let popover = app.get_webview_window("popover")?;
    popover
        .available_monitors()
        .ok()?
        .into_iter()
        .find_map(|monitor| {
            let position = monitor.position();
            let size = monitor.size();
            let scale = monitor.scale_factor().max(1.0);
            let center_x = position.x as f64 + size.width as f64 / 2.0;
            let center_y = position.y as f64 + size.height as f64 / 2.0;
            (cg_display_id_at_physical_point(center_x, center_y, scale) == Some(display_id))
                .then_some((position.x, position.y, size.width, size.height, scale))
        })
}

#[cfg(target_os = "macos")]
fn align_camera_bubble_to_selected_window(
    app: &AppHandle,
    state: &NativeFullscreenRecordingState,
    target_window_id: u32,
    generation: u64,
) -> Result<(), String> {
    align_camera_bubble_to_selected_window_while(
        app,
        state,
        target_window_id,
        generation,
        RestoreRetryBehavior::Invalidate,
        || state.warm_generation.load(Ordering::SeqCst) == generation,
    )
}

#[cfg(target_os = "macos")]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum RestoreRetryBehavior {
    Preserve,
    Invalidate,
}

#[cfg(target_os = "macos")]
fn align_camera_bubble_to_selected_window_while(
    app: &AppHandle,
    state: &NativeFullscreenRecordingState,
    target_window_id: u32,
    generation: u64,
    restore_retry_behavior: RestoreRetryBehavior,
    can_align: impl Fn() -> bool,
) -> Result<(), String> {
    if !can_align() {
        return Err("Recording stopped while positioning the Clips camera.".into());
    }
    let content = SCShareableContent::get()
        .map_err(|error| format!("shareable content lookup failed: {error:?}"))?;
    let _geometry_operation = state
        .camera_geometry_operation
        .lock()
        .map_err(|error| format!("camera geometry lock failed: {error}"))?;
    if !can_align() {
        return Err("Recording stopped while positioning the Clips camera.".into());
    }
    if restore_retry_behavior == RestoreRetryBehavior::Invalidate {
        invalidate_camera_capture_restore_retry(state);
    }
    align_camera_bubble_to_selected_window_inner(
        app,
        state,
        target_window_id,
        generation,
        &can_align,
        true,
        content,
    )
    .map(|_| ())
}

#[cfg(target_os = "macos")]
fn invalidate_camera_capture_restore_retry(state: &NativeFullscreenRecordingState) {
    state
        .camera_capture_restore_retry_epoch
        .fetch_add(1, Ordering::SeqCst);
    if let Ok(mut active_retry) = state.camera_capture_restore_retry_generation.lock() {
        *active_retry = None;
    }
}

#[cfg(target_os = "macos")]
fn align_camera_bubble_to_selected_window_inner(
    app: &AppHandle,
    state: &NativeFullscreenRecordingState,
    target_window_id: u32,
    generation: u64,
    can_align: &impl Fn() -> bool,
    force_capture_enabled: bool,
    content: SCShareableContent,
) -> Result<SCShareableContent, String> {
    if !can_align() {
        return Err("Recording stopped while positioning the Clips camera.".into());
    }
    let bubble = app
        .get_webview_window("bubble")
        .ok_or_else(|| "The Clips camera preview is unavailable for this recording.".to_string())?;
    {
        let mut capture_override = state
            .camera_bubble_capture_override
            .lock()
            .map_err(|error| format!("camera capture state lock failed: {error}"))?;
        if !can_align() {
            return Err("Recording stopped while positioning the Clips camera.".into());
        }
        if *capture_override != Some(generation) || force_capture_enabled {
            *capture_override = Some(generation);
            crate::util::set_window_capture_excluded_and_wait(&bubble, false)?;
        }
    }
    let target = content
        .windows()
        .into_iter()
        .find(|window| window.window_id() == target_window_id)
        .ok_or_else(|| "The selected window is no longer available.".to_string())?;
    if !can_align() {
        return Err("Recording stopped while positioning the Clips camera.".into());
    }
    let displays = content.displays();
    let display = display_for_window(&displays, target.frame())
        .ok_or_else(|| "The selected window is no longer visible on a display.".to_string())?;
    let display_frame = display.frame();
    let source_rect = window_capture_rect(target.frame(), display_frame)?;
    let display_id = display.display_id();
    let (monitor_x, monitor_y, _, _, scale) = monitor_geometry_for_display_id(app, display_id)
        .ok_or_else(|| "The selected window's display is unavailable.".to_string())?;
    let current_position = bubble
        .outer_position()
        .map_err(|error| format!("read Clips camera position: {error}"))?;
    let bubble_size = bubble
        .outer_size()
        .map_err(|error| format!("read Clips camera size: {error}"))?;
    let target_x = monitor_x + (source_rect.x * scale).round() as i32;
    let target_y = monitor_y + (source_rect.y * scale).round() as i32;
    let target_width = (source_rect.width * scale).round() as u32;
    let target_height = (source_rect.height * scale).round() as u32;
    let Some(((min_x, min_y), (max_x, max_y))) = camera_bubble_capture_bounds(
        (target_x, target_y),
        (target_width, target_height),
        (bubble_size.width, bubble_size.height),
        (12.0 * scale).round() as i32,
    ) else {
        return Err("The selected window is too small to include the Clips camera.".into());
    };

    let already_inside = current_position.x >= min_x
        && current_position.x <= max_x
        && current_position.y >= min_y
        && current_position.y <= max_y;
    let mut alignment = state
        .camera_bubble_alignment
        .lock()
        .map_err(|error| format!("camera alignment state lock failed: {error}"))?;
    if !can_align() {
        return Err("Recording stopped while positioning the Clips camera.".into());
    }
    let current_position = (current_position.x, current_position.y);
    let previous_alignment = *alignment;
    if !should_auto_align_camera_bubble(
        current_position,
        previous_alignment.map(|previous| previous.aligned_position),
        already_inside,
    ) {
        *alignment = None;
        return Ok(content);
    }

    let aligned_position = (min_x, max_y);
    let original_position = previous_alignment
        .filter(|previous| current_position == previous.aligned_position)
        .map(|previous| previous.original_position)
        .unwrap_or(current_position);
    if current_position != aligned_position {
        bubble
            .set_position(PhysicalPosition::new(
                aligned_position.0,
                aligned_position.1,
            ))
            .map_err(|error| format!("position Clips camera over selected window: {error}"))?;
    }
    *alignment = Some(CameraBubbleAlignment {
        original_position,
        aligned_position,
        generation,
    });
    Ok(content)
}

#[cfg(target_os = "macos")]
fn align_camera_bubble_to_selected_display(
    app: &AppHandle,
    state: &NativeFullscreenRecordingState,
    target_display_id: Option<u32>,
    generation: u64,
) -> Result<(), String> {
    let can_align = || state.warm_generation.load(Ordering::SeqCst) == generation;
    if !can_align() {
        return Err("Recording stopped while positioning the Clips camera.".into());
    }
    let content = SCShareableContent::get()
        .map_err(|error| format!("shareable content lookup failed: {error:?}"))?;
    let _geometry_operation = state
        .camera_geometry_operation
        .lock()
        .map_err(|error| format!("camera geometry lock failed: {error}"))?;
    if !can_align() {
        return Err("Recording stopped while positioning the Clips camera.".into());
    }
    invalidate_camera_capture_restore_retry(state);
    let displays = content.displays();
    let display = select_capture_display(
        &displays,
        |display| display.display_id(),
        target_display_id,
        false,
    )?;
    let display_id = display.display_id();
    let (target_x, target_y, target_width, target_height, scale) =
        monitor_geometry_for_display_id(app, display_id)
            .ok_or_else(|| "The selected display is unavailable.".to_string())?;
    let bubble = app
        .get_webview_window("bubble")
        .ok_or_else(|| "The Clips camera preview is unavailable for this recording.".to_string())?;
    {
        let mut capture_override = state
            .camera_bubble_capture_override
            .lock()
            .map_err(|error| format!("camera capture state lock failed: {error}"))?;
        if !can_align() {
            return Err("Recording stopped while positioning the Clips camera.".into());
        }
        if *capture_override != Some(generation) {
            *capture_override = Some(generation);
            crate::util::set_window_capture_excluded_and_wait(&bubble, false)?;
        }
    }

    let current_position = bubble
        .outer_position()
        .map_err(|error| format!("read Clips camera position: {error}"))?;
    let bubble_size = bubble
        .outer_size()
        .map_err(|error| format!("read Clips camera size: {error}"))?;
    let Some(((min_x, min_y), (max_x, max_y))) = camera_bubble_capture_bounds(
        (target_x, target_y),
        (target_width, target_height),
        (bubble_size.width, bubble_size.height),
        (12.0 * scale).round() as i32,
    ) else {
        return Err("The selected display is too small to include the Clips camera.".into());
    };
    let already_inside = current_position.x >= min_x
        && current_position.x <= max_x
        && current_position.y >= min_y
        && current_position.y <= max_y;
    let current_position = (current_position.x, current_position.y);
    let mut alignment = state
        .camera_bubble_alignment
        .lock()
        .map_err(|error| format!("camera alignment state lock failed: {error}"))?;
    if !can_align() {
        return Err("Recording stopped while positioning the Clips camera.".into());
    }
    let previous_alignment = *alignment;
    if !should_auto_align_camera_bubble(
        current_position,
        previous_alignment.map(|previous| previous.aligned_position),
        already_inside,
    ) {
        *alignment = None;
        return Ok(());
    }

    let aligned_position = (min_x, max_y);
    let original_position = previous_alignment
        .filter(|previous| current_position == previous.aligned_position)
        .map(|previous| previous.original_position)
        .unwrap_or(current_position);
    if current_position != aligned_position {
        if !can_align() {
            return Err("Recording stopped while positioning the Clips camera.".into());
        }
        bubble
            .set_position(PhysicalPosition::new(
                aligned_position.0,
                aligned_position.1,
            ))
            .map_err(|error| format!("position Clips camera over selected display: {error}"))?;
    }
    *alignment = Some(CameraBubbleAlignment {
        original_position,
        aligned_position,
        generation,
    });
    Ok(())
}

#[cfg(target_os = "macos")]
fn restore_camera_bubble_alignment(
    app: &AppHandle,
    state: &NativeFullscreenRecordingState,
    generation: Option<u64>,
) {
    let Ok(_geometry_operation) = state.camera_geometry_operation.lock() else {
        return;
    };
    restore_camera_bubble_alignment_inner(app, state, generation);
}

#[cfg(target_os = "macos")]
fn restore_camera_bubble_alignment_inner(
    app: &AppHandle,
    state: &NativeFullscreenRecordingState,
    generation: Option<u64>,
) {
    if let Ok(mut guard) = state.camera_bubble_alignment.lock() {
        if let Some(alignment) = *guard {
            if generation.is_none_or(|generation| alignment.generation == generation) {
                if let Some(bubble) = app.get_webview_window("bubble") {
                    if bubble.outer_position().is_ok_and(|position| {
                        (position.x, position.y) == alignment.aligned_position
                    }) {
                        if let Err(error) = bubble.set_position(PhysicalPosition::new(
                            alignment.original_position.0,
                            alignment.original_position.1,
                        )) {
                            eprintln!(
                                "[clips-tray] could not restore Clips camera position: {error}"
                            );
                        }
                    }
                }
                *guard = None;
            }
        }
    }

    let Ok(mut capture_override) = state.camera_bubble_capture_override.lock() else {
        return;
    };
    let Some(override_generation) = *capture_override else {
        return;
    };
    if generation.is_some_and(|generation| generation != override_generation) {
        return;
    }
    let Some(bubble) = app.get_webview_window("bubble") else {
        *capture_override = None;
        return;
    };
    let excluded = !crate::config::show_in_screen_capture(app);
    let mut restore_error = None;
    for attempt in 0..2 {
        match crate::util::set_window_capture_excluded_and_wait(&bubble, excluded) {
            Ok(()) => {
                *capture_override = None;
                return;
            }
            Err(error) => {
                restore_error = Some(error);
                if attempt == 0 {
                    std::thread::sleep(Duration::from_millis(100));
                }
            }
        }
    }
    if let Some(error) = restore_error {
        eprintln!("[clips-tray] could not restore Clips camera capture preference: {error}");
        drop(capture_override);
        schedule_camera_capture_restore_retry(app, state, override_generation);
    }
}

#[cfg(target_os = "macos")]
fn schedule_camera_capture_restore_retry(
    app: &AppHandle,
    state: &NativeFullscreenRecordingState,
    generation: u64,
) {
    let Ok(mut active_retry) = state.camera_capture_restore_retry_generation.lock() else {
        return;
    };
    if *active_retry == Some(generation) {
        return;
    }
    *active_retry = Some(generation);
    let retry_epoch = state
        .camera_capture_restore_retry_epoch
        .fetch_add(1, Ordering::SeqCst)
        .wrapping_add(1);
    drop(active_retry);

    let app = app.clone();
    std::thread::spawn(move || {
        let mut retry_delay = Duration::from_secs(1);
        loop {
            std::thread::sleep(retry_delay);
            let state = app.state::<NativeFullscreenRecordingState>();
            let _geometry_operation = match state.camera_geometry_operation.lock() {
                Ok(guard) => guard,
                Err(error) => {
                    eprintln!("[clips-tray] camera privacy retry geometry lock failed: {error}");
                    retry_delay = Duration::from_secs((retry_delay.as_secs() * 2).min(30));
                    continue;
                }
            };
            let is_current_retry = state
                .camera_capture_restore_retry_generation
                .lock()
                .is_ok_and(|active_retry| *active_retry == Some(generation))
                && state
                    .camera_capture_restore_retry_epoch
                    .load(Ordering::SeqCst)
                    == retry_epoch;
            if !is_current_retry {
                return;
            }
            let current_override = match state.camera_bubble_capture_override.lock() {
                Ok(override_generation) => *override_generation,
                Err(error) => {
                    eprintln!("[clips-tray] camera privacy retry state lock failed: {error}");
                    retry_delay = Duration::from_secs((retry_delay.as_secs() * 2).min(30));
                    continue;
                }
            };
            if current_override != Some(generation) {
                drop(_geometry_operation);
                clear_camera_capture_restore_retry_if_current(&state, generation, retry_epoch);
                return;
            }

            restore_camera_bubble_alignment_inner(&app, &state, Some(generation));
            let still_overridden = match state.camera_bubble_capture_override.lock() {
                Ok(override_generation) => *override_generation == Some(generation),
                Err(error) => {
                    eprintln!("[clips-tray] camera privacy retry state lock failed: {error}");
                    true
                }
            };
            drop(_geometry_operation);
            if !still_overridden {
                clear_camera_capture_restore_retry_if_current(&state, generation, retry_epoch);
                return;
            }

            eprintln!("[clips-tray] camera privacy retry failed; will retry");
            retry_delay = Duration::from_secs((retry_delay.as_secs() * 2).min(30));
        }
    });
}

#[cfg(target_os = "macos")]
fn clear_camera_capture_restore_retry_if_current(
    state: &NativeFullscreenRecordingState,
    generation: u64,
    retry_epoch: u64,
) {
    if state
        .camera_capture_restore_retry_epoch
        .load(Ordering::SeqCst)
        != retry_epoch
    {
        return;
    }
    if let Ok(mut active_retry) = state.camera_capture_restore_retry_generation.lock() {
        if state
            .camera_capture_restore_retry_epoch
            .load(Ordering::SeqCst)
            == retry_epoch
            && *active_retry == Some(generation)
        {
            *active_retry = None;
        }
    }
}

#[cfg(target_os = "macos")]
fn ensure_camera_bubble_capture_preference_restored(
    app: &AppHandle,
    state: &NativeFullscreenRecordingState,
    generation: Option<u64>,
) -> Result<(), String> {
    let _geometry_operation = state
        .camera_geometry_operation
        .lock()
        .map_err(|error| format!("camera geometry lock failed: {error}"))?;
    restore_camera_bubble_alignment_inner(app, state, generation);
    let capture_override = state
        .camera_bubble_capture_override
        .lock()
        .map_err(|error| format!("camera capture state lock failed: {error}"))?;
    if capture_override.is_some_and(|override_generation| {
        generation.is_none_or(|generation| generation == override_generation)
    }) {
        return Err("Could not restore the Clips camera capture privacy setting.".to_string());
    }
    Ok(())
}

#[cfg(target_os = "macos")]
fn restore_camera_bubble_after_restart_failure(
    app: &AppHandle,
    state: &NativeFullscreenRecordingState,
    restart: &RestartInfo,
) {
    if restart.include_camera_overlay {
        restore_camera_bubble_alignment(app, state, Some(restart.alignment_generation));
    }
}

#[cfg(target_os = "macos")]
fn start_native_session_locked(
    app: &AppHandle,
    state: &State<'_, NativeFullscreenRecordingState>,
    recording_id: &str,
    include_audio: bool,
    capture_system_audio: bool,
    include_camera_overlay: bool,
    mic_device_id: Option<String>,
    mic_device_label: Option<String>,
    capture_region: Option<NativeCaptureRegion>,
    own_storage: bool,
    frame_rate: u32,
    defer_recording_output: bool,
    expected_generation: Option<u64>,
    required_display_id: Option<u32>,
) -> Result<NativeFullscreenStartInfo, String> {
    let safe_id = sanitize_recording_id(recording_id);
    reset_native_upload_completion_state();
    ensure_camera_bubble_capture_preference_restored(app, state, None)?;
    let window_selection = crate::state::SelectedRecordingWindow::get(app);
    let target_window_id = window_selection.map(|selection| selection.window_id);
    let target_window_dimensions =
        window_selection.map(|selection| (selection.width, selection.height));
    let alignment_generation =
        expected_generation.unwrap_or_else(|| state.warm_generation.load(Ordering::SeqCst));
    let capture_display_id = required_display_id.or_else(|| tray_display_id(app));
    if include_camera_overlay {
        let alignment = if let Some(target_window_id) = target_window_id {
            align_camera_bubble_to_selected_window(
                app,
                state,
                target_window_id,
                alignment_generation,
            )
        } else if capture_region.is_none() {
            align_camera_bubble_to_selected_display(
                app,
                state,
                capture_display_id,
                alignment_generation,
            )
        } else {
            Ok(())
        };
        if let Err(error) = alignment {
            restore_camera_bubble_alignment(app, state, Some(alignment_generation));
            return Err(error);
        }
    }
    let has_specific_mic = mic_device_id
        .as_deref()
        .is_some_and(|v| !v.trim().is_empty())
        || mic_device_label
            .as_deref()
            .is_some_and(|v| !v.trim().is_empty());
    let session_result = (|| match start_screencapturekit_recording(
        app,
        &safe_id,
        include_audio,
        capture_system_audio,
        include_camera_overlay,
        alignment_generation,
        mic_device_id.as_deref(),
        mic_device_label.as_deref(),
        target_window_id,
        target_window_dimensions,
        capture_region,
        own_storage,
        defer_recording_output,
        frame_rate,
        required_display_id,
        capture_display_id,
    ) {
        Ok(session) => Ok(session),
        Err(sck_err) => {
            if defer_recording_output
                || frame_rate != NATIVE_CAPTURE_FPS
                || required_display_id.is_some()
                || sck_err.starts_with(CAPTURE_STOP_PENDING_PREFIX)
            {
                // A pending-stop refusal means a previous ScreenCaptureKit
                // session may still be live at the OS level. `screencapture`
                // is not guaranteed independent of ScreenCaptureKit on every
                // macOS version, so falling back to it here could race the
                // same still-tearing-down session this guard exists to avoid.
                return Err(sck_err);
            }
            if let Some(permission_err) = should_skip_screencapture_fallback(&sck_err) {
                eprintln!(
                        "[clips-tray] ScreenCaptureKit recording unavailable due to screen-capture permission; not falling back to screencapture: {sck_err}"
                    );
                return Err(permission_err);
            }
            if target_window_id.is_some() {
                return Err(format!(
                    "ScreenCaptureKit could not start the selected window recording: {sck_err}"
                ));
            }
            if include_audio {
                let mic_description = if has_specific_mic {
                    "the selected microphone"
                } else {
                    "the resolved default microphone"
                };
                return Err(format!(
                        "ScreenCaptureKit recording failed before it could use {mic_description} ({sck_err}). Clips did not fall back to macOS screencapture because that would ignore the requested input."
                    ));
            }
            eprintln!(
                    "[clips-tray] ScreenCaptureKit recording unavailable; falling back to screencapture: {sck_err}"
                );
            start_screencapture_recording(
                    app,
                    &safe_id,
                    include_audio,
                    capture_system_audio,
                    capture_region,
                    own_storage,
                )
                .map_err(|fallback_err| {
                    format!(
                        "ScreenCaptureKit recording failed ({sck_err}); screencapture fallback failed ({fallback_err})"
                    )
                })
        }
    })();
    let mut session = match session_result {
        Ok(session) => session,
        Err(error) => {
            restore_camera_bubble_alignment(app, state, Some(alignment_generation));
            return Err(error);
        }
    };
    session.restart.alignment_generation = alignment_generation;
    let width = session.width;
    let height = session.height;
    let frame_rate = session.restart.frame_rate;
    let started_at_ms = session.started_at_ms;
    let start_uncertainty_ms = session.start_uncertainty_ms;

    let previous = {
        let mut guard = match state.inner.lock() {
            Ok(guard) => guard,
            Err(error) => {
                discard_session(&mut session);
                restore_camera_bubble_alignment(app, state, Some(alignment_generation));
                return Err(format!("native recording state lock failed: {error}"));
            }
        };
        if let Some(expected) = expected_generation {
            if state.warm_generation.load(Ordering::SeqCst) != expected {
                drop(guard);
                discard_session(&mut session);
                restore_camera_bubble_alignment(app, state, Some(expected));
                return Err("Recording cancelled while warming up.".to_string());
            }
        }
        if lock_start_fence(&state.start_fence).is_cancelled(&session.restart.safe_id) {
            drop(guard);
            discard_session(&mut session);
            restore_camera_bubble_alignment(app, state, Some(alignment_generation));
            return Err("Recording cancelled while warming up.".to_string());
        }
        let previous = guard.take();
        *guard = Some(session);
        previous
    };
    if let Some(mut previous) = previous {
        discard_session(&mut previous);
    }

    Ok(NativeFullscreenStartInfo {
        recording_id: recording_id.to_string(),
        width,
        height,
        frame_rate,
        started_at_ms,
        start_uncertainty_ms,
    })
}

#[cfg(target_os = "macos")]
fn persist_active_recording_intent(
    session: &NativeFullscreenSession,
    recording_id: &str,
    server_url: Option<&str>,
    has_camera: bool,
) {
    let Some(server_url) = server_url.filter(|value| !value.trim().is_empty()) else {
        return;
    };
    if let Err(error) = persist_recording_intent(
        &session.path,
        recording_id,
        server_url,
        session.mime_type,
        session.width,
        session.height,
        session.restart.include_audio || session.restart.capture_system_audio,
        session.restart.mic_captured_in_file,
        session.restart.capture_system_audio,
        has_camera,
        session.restart.frame_rate,
        Some(session.started_at_ms),
        Some(session.start_uncertainty_ms),
        session.custom_pipeline,
        session.audio_cleanup_applied,
        session.restart.own_storage,
    ) {
        eprintln!("[clips-tray] native recording recovery intent unavailable: {error}");
    }
}

#[tauri::command]
pub async fn native_fullscreen_recording_warm(
    app: AppHandle,
    recording_id: String,
    include_audio: bool,
    capture_system_audio: bool,
    include_camera_overlay: bool,
    mic_device_id: Option<String>,
    mic_device_label: Option<String>,
    capture_region: Option<NativeCaptureRegion>,
    capture_frame_rate: Option<u32>,
    own_storage: bool,
) -> Result<(), String> {
    let capture_frame_rate = validated_capture_frame_rate(capture_frame_rate)?;
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (
            app,
            recording_id,
            include_audio,
            capture_system_audio,
            include_camera_overlay,
            mic_device_id,
            mic_device_label,
            capture_region,
            capture_frame_rate,
            own_storage,
        );
        Ok(())
    }

    #[cfg(target_os = "macos")]
    {
        let app_for_warm = app.clone();
        let recording_id_for_warm = recording_id.clone();
        let generation_before_warm = app
            .state::<NativeFullscreenRecordingState>()
            .warm_generation
            .fetch_add(1, Ordering::SeqCst)
            .wrapping_add(1);
        let in_flight = StartInFlight::register(
            &app.state::<NativeFullscreenRecordingState>().start_fence,
            sanitize_recording_id(&recording_id),
        );
        let warm_result = tauri::async_runtime::spawn_blocking(move || {
            let state = app_for_warm.state::<NativeFullscreenRecordingState>();
            start_native_session_locked(
                &app_for_warm,
                &state,
                &recording_id_for_warm,
                include_audio,
                capture_system_audio,
                include_camera_overlay,
                mic_device_id,
                mic_device_label,
                capture_region,
                own_storage,
                capture_frame_rate,
                true,
                Some(generation_before_warm),
                None,
            )
        })
        .await;
        drop(in_flight);
        match warm_result {
            Ok(Ok(_)) => {}
            Ok(Err(err)) => {
                eprintln!(
                    "[clips-tray] recording pre-warm unavailable; will start normally at begin: {err}"
                );
            }
            Err(join_err) => {
                eprintln!("[clips-tray] recording pre-warm task panicked: {join_err}");
            }
        }
        Ok(())
    }
}

#[tauri::command]
pub async fn native_fullscreen_recording_begin(
    app: AppHandle,
    state: State<'_, NativeFullscreenRecordingState>,
    recording_id: String,
    include_audio: bool,
    capture_system_audio: bool,
    mic_device_id: Option<String>,
    mic_device_label: Option<String>,
    capture_region: Option<NativeCaptureRegion>,
    capture_frame_rate: Option<u32>,
    local_only: Option<bool>,
    has_camera: Option<bool>,
    include_camera_overlay: bool,
    rich_tracks: Option<bool>,
    camera_label: Option<String>,
    max_duration_ms: Option<u64>,
    upload_mode: Option<String>,
    display_id: Option<u32>,
    own_storage: bool,
) -> Result<NativeFullscreenStartInfo, String> {
    let capture_frame_rate = validated_capture_frame_rate(capture_frame_rate)?;
    if max_duration_ms.is_some_and(|value| !(1_000..=120_000).contains(&value)) {
        return Err("Native recording max duration must be between 1000 and 120000 ms.".into());
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (
            app,
            state,
            recording_id,
            include_audio,
            capture_system_audio,
            mic_device_id,
            mic_device_label,
            capture_region,
            capture_frame_rate,
            local_only,
            has_camera,
            include_camera_overlay,
            rich_tracks,
            camera_label,
            max_duration_ms,
            upload_mode,
            display_id,
            own_storage,
        );
        return Err("Native full-screen recording is currently macOS-only.".into());
    }

    #[cfg(target_os = "macos")]
    {
        // Live-upload credentials (server URL + cookie + auth token) live in the
        // shared session state the renderer keeps warm via
        // `meetings_watcher_set_session`. Read them from there instead of taking
        // them as command args. Local-only recordings never upload, so leave
        // their creds `None` regardless of what the session currently holds.
        let (server_url, auth_token, cookie) = if local_only.unwrap_or(false) {
            (None, None, None)
        } else {
            let snapshot = app
                .try_state::<crate::meetings_watcher::MeetingsWatcherState>()
                .map(|s| s.session_snapshot())
                .unwrap_or_default();
            (
                snapshot.server_url,
                snapshot.auth_token,
                snapshot.session_cookie,
            )
        };

        if !local_only.unwrap_or(false) {
            crate::remote_flags::spawn_refresh(app.clone());
        }

        let selected_window = crate::state::SelectedRecordingWindow::get(&app);
        validate_capture_request(
            capture_frame_rate,
            rich_tracks.unwrap_or(false),
            max_duration_ms.is_some(),
            selected_window.is_some(),
            capture_region.is_some(),
        )?;
        validate_bounded_take(max_duration_ms.is_some(), display_id, server_url.as_deref())?;
        let required_display_id = max_duration_ms.and(display_id);
        let safe_id = sanitize_recording_id(&recording_id);
        let _in_flight = StartInFlight::register(&state.start_fence, safe_id.clone());
        if lock_start_fence(&state.start_fence).is_cancelled(&safe_id) {
            return Err(NATIVE_START_CANCELLED.into());
        }
        let is_warmed = {
            let guard = state.inner.lock().map_err(|e| e.to_string())?;
            let generation = state.warm_generation.load(Ordering::SeqCst);
            guard.as_ref().is_some_and(|session| {
                should_reuse_warmed_native_session(
                    session,
                    &safe_id,
                    generation,
                    include_camera_overlay,
                    selected_window.map(|selection| selection.window_id),
                    capture_frame_rate,
                    max_duration_ms.is_some(),
                )
            })
        };
        if !is_warmed {
            let generation = state
                .warm_generation
                .fetch_add(1, Ordering::SeqCst)
                .wrapping_add(1);
            let pending_warm_session = {
                let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
                if guard
                    .as_ref()
                    .is_some_and(|session| session.pending_recording_output)
                {
                    guard.take()
                } else {
                    None
                }
            };
            if let Some(mut pending_warm_session) = pending_warm_session {
                restore_camera_bubble_alignment(
                    &app,
                    &state,
                    Some(pending_warm_session.restart.alignment_generation),
                );
                discard_session(&mut pending_warm_session);
            }
            let start_requested_ms = Utc::now().timestamp_millis();
            let info = start_native_session_locked(
                &app,
                &state,
                &recording_id,
                include_audio,
                capture_system_audio,
                include_camera_overlay,
                mic_device_id,
                mic_device_label,
                capture_region,
                own_storage,
                capture_frame_rate,
                false,
                Some(generation),
                required_display_id,
            )?;
            // The guard's scope ends before the start confirmation awaits, so
            // this command's future never holds the lock across an await.
            {
                let mut guard = match state.inner.lock() {
                    Ok(guard) => guard,
                    Err(error) => {
                        let error_message = error.to_string();
                        let mut guard = error.into_inner();
                        let mut failed_session = guard.take();
                        drop(guard);
                        #[cfg(target_os = "macos")]
                        let restore_generation = failed_session
                            .as_ref()
                            .map(|session| session.restart.alignment_generation)
                            .unwrap_or(generation);
                        if let Some(session) = failed_session.as_mut() {
                            discard_session(session);
                        }
                        #[cfg(target_os = "macos")]
                        if let Err(restore_error) = ensure_camera_bubble_capture_preference_restored(
                            &app,
                            &state,
                            Some(restore_generation),
                        ) {
                            eprintln!(
                                "[clips-tray] could not restore camera privacy after session lock failure: {restore_error}"
                            );
                        }
                        return Err(format!(
                            "native recording state lock failed: {error_message}"
                        ));
                    }
                };
                let Some(session) = guard
                    .as_mut()
                    .filter(|session| session.restart.safe_id == safe_id)
                else {
                    return Err(NATIVE_START_CANCELLED.into());
                };
                attach_live_uploader_to_session(
                    &app,
                    session,
                    &recording_id,
                    server_url.as_deref(),
                    auth_token.as_deref(),
                    cookie.as_deref(),
                    include_audio,
                    has_camera.unwrap_or(false),
                );
                if rich_tracks.unwrap_or(false) {
                    attach_rich_recording(
                        &app,
                        session,
                        &recording_id,
                        server_url.as_deref(),
                        auth_token.as_deref(),
                        cookie.as_deref(),
                        has_camera.unwrap_or(false),
                        camera_label.as_deref(),
                    );
                }
                persist_active_recording_intent(
                    session,
                    &recording_id,
                    server_url.as_deref(),
                    has_camera.unwrap_or(false),
                );
            }
            let info = if max_duration_ms.is_some() {
                confirm_native_recording_started(
                    &app,
                    &state,
                    info,
                    start_requested_ms,
                    server_url.as_deref(),
                    has_camera.unwrap_or(false),
                )
                .await?
            } else {
                info
            };
            spawn_native_duration_watchdog(
                app.clone(),
                recording_id,
                max_duration_ms,
                server_url,
                auth_token,
                cookie,
                local_only.unwrap_or(false),
                include_audio || capture_system_audio,
                has_camera.unwrap_or(false),
                upload_mode,
            );
            return Ok(info);
        }

        let mic_state = {
            let guard = state.inner.lock().map_err(|e| e.to_string())?;
            guard.as_ref().and_then(|s| match s.backend.as_ref() {
                Some(NativeFullscreenBackend::ScreenCaptureKit {
                    mic_ready,
                    mic_sample_count,
                    ..
                }) => mic_ready
                    .as_ref()
                    .map(|ready| (Arc::clone(ready), mic_sample_count.clone())),
                Some(NativeFullscreenBackend::CustomScreenCaptureKit { mic_ready, .. }) => {
                    mic_ready.as_ref().map(|ready| (Arc::clone(ready), None))
                }
                _ => None,
            })
        };
        let mut mic_ready_before_attach: Option<bool> = None;
        let mut mic_samples_before_attach: Option<u64> = None;
        let mut mic_warm_wait_ms: Option<u128> = None;
        if let Some((ready, sample_count)) = mic_state {
            let wait_started = Instant::now();
            let deadline = Instant::now() + Duration::from_millis(MIC_WARM_TIMEOUT_MS);
            while !ready.load(Ordering::Relaxed) && Instant::now() < deadline {
                tokio::time::sleep(Duration::from_millis(15)).await;
            }
            mic_ready_before_attach = Some(ready.load(Ordering::Relaxed));
            mic_samples_before_attach = sample_count
                .as_ref()
                .map(|samples| samples.load(Ordering::Relaxed));
            mic_warm_wait_ms = Some(wait_started.elapsed().as_millis());
        }

        let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
        let session = guard
            .as_mut()
            .filter(|session| session.restart.safe_id == safe_id)
            .ok_or_else(|| NATIVE_START_CANCELLED.to_string())?;
        let width = session.width;
        let height = session.height;
        match session.backend.as_ref() {
            Some(NativeFullscreenBackend::ScreenCaptureKit {
                stream, recording, ..
            }) => {
                stream
                    .lock()
                    .map_err(|e| format!("ScreenCaptureKit stream lock poisoned: {e}"))?
                    .add_recording_output(recording)
                    .map_err(|e| format!("add recording output failed: {e:?}"))?;
            }
            Some(NativeFullscreenBackend::CustomScreenCaptureKit {
                recording_enabled, ..
            }) => {
                recording_enabled.store(true, Ordering::SeqCst);
            }
            _ => {}
        }
        if mic_ready_before_attach.is_some() || mic_samples_before_attach.is_some() {
            eprintln!(
                "[clips-tray] ScreenCaptureKit recording output attached: mic_ready_before_attach={} mic_samples_before_attach={} mic_warm_wait_ms={}",
                mic_ready_before_attach
                    .map(|ready| ready.to_string())
                    .unwrap_or_else(|| "n/a".to_string()),
                mic_samples_before_attach
                    .map(|samples| samples.to_string())
                    .unwrap_or_else(|| "n/a".to_string()),
                mic_warm_wait_ms
                    .map(|ms| ms.to_string())
                    .unwrap_or_else(|| "n/a".to_string())
            );
        }
        let now = Instant::now();
        let started_at_ms = Utc::now().timestamp_millis();
        session.started_at = now;
        session.started_at_ms = started_at_ms;
        session.start_uncertainty_ms = 1;
        session.current_segment_started_at = now;
        session.pending_recording_output = false;

        attach_live_uploader_to_session(
            &app,
            session,
            &recording_id,
            server_url.as_deref(),
            auth_token.as_deref(),
            cookie.as_deref(),
            include_audio,
            has_camera.unwrap_or(false),
        );
        if rich_tracks.unwrap_or(false) {
            attach_rich_recording(
                &app,
                session,
                &recording_id,
                server_url.as_deref(),
                auth_token.as_deref(),
                cookie.as_deref(),
                has_camera.unwrap_or(false),
                camera_label.as_deref(),
            );
        }
        persist_active_recording_intent(
            session,
            &recording_id,
            server_url.as_deref(),
            has_camera.unwrap_or(false),
        );

        let info = NativeFullscreenStartInfo {
            recording_id,
            width,
            height,
            frame_rate: session.restart.frame_rate,
            started_at_ms,
            start_uncertainty_ms: session.start_uncertainty_ms,
        };
        drop(guard);
        spawn_native_duration_watchdog(
            app,
            info.recording_id.clone(),
            max_duration_ms,
            server_url,
            auth_token,
            cookie,
            local_only.unwrap_or(false),
            include_audio || capture_system_audio,
            has_camera.unwrap_or(false),
            upload_mode,
        );
        Ok(info)
    }
}

#[cfg(target_os = "macos")]
const NATIVE_START_ACK_TIMEOUT: Duration = Duration::from_secs(5);

#[cfg(target_os = "macos")]
enum NativeStartAck {
    Pending,
    Started {
        started_at_ms: i64,
        uncertainty_ms: u64,
    },
    Failed(String),
}

/// The start of a recording seen only through a window of wall-clock time:
/// the window's midpoint, give or take half the window and one frame.
#[cfg(any(target_os = "macos", test))]
fn start_within_window(window_start_ms: i64, window_end_ms: i64, frame_rate: u32) -> (i64, u64) {
    let window_ms = window_end_ms.saturating_sub(window_start_ms).max(0);
    let frame_ms = u64::from(1000_u32.div_ceil(frame_rate.max(1)));
    (
        window_start_ms + window_ms / 2,
        (window_ms as u64).div_ceil(2) + frame_ms,
    )
}

/// Wall-clock milliseconds of a host-clock time, such as a sample's
/// presentation time, and the uncertainty of reading the two clocks.
#[cfg(target_os = "macos")]
fn host_seconds_to_wall_ms(host_secs: f64) -> Option<(i64, u64)> {
    if !host_secs.is_finite() {
        return None;
    }
    let (numer, denom) = rich_recording::host_timebase();
    let ticks_to_secs = |ticks: u64| ticks as f64 * f64::from(numer) / f64::from(denom) / 1e9;
    let before = ticks_to_secs(rich_recording::host_ticks());
    let wall_ms = Utc::now().timestamp_micros() as f64 / 1000.0;
    let after = ticks_to_secs(rich_recording::host_ticks());
    let age_ms = ((before + after) / 2.0 - host_secs) * 1000.0;
    if !(0.0..=60_000.0).contains(&age_ms) {
        return None;
    }
    let read_gap_ms = (after - before) * 500.0;
    Some((
        (wall_ms - age_ms).round() as i64,
        (read_gap_ms + 0.5).ceil() as u64,
    ))
}

#[cfg(target_os = "macos")]
fn native_start_ack(session: &NativeFullscreenSession, window_start_ms: i64) -> NativeStartAck {
    let frame_rate = session.restart.frame_rate;
    match session.backend.as_ref() {
        Some(NativeFullscreenBackend::ScreenCaptureKit { finish, .. }) => {
            if let Some(error) = finish.failure() {
                return NativeStartAck::Failed(error);
            }
            match finish.started_at_ms() {
                Some(did_start_ms) => {
                    let (started_at_ms, uncertainty_ms) =
                        start_within_window(window_start_ms, did_start_ms, frame_rate);
                    NativeStartAck::Started {
                        started_at_ms,
                        uncertainty_ms,
                    }
                }
                None => NativeStartAck::Pending,
            }
        }
        Some(NativeFullscreenBackend::CustomScreenCaptureKit { writer, .. }) => {
            if let Some(error) = writer.failure() {
                return NativeStartAck::Failed(error);
            }
            let Some(first_frame_host_secs) = writer.first_video_appended_host_secs() else {
                return NativeStartAck::Pending;
            };
            let (started_at_ms, uncertainty_ms) = host_seconds_to_wall_ms(first_frame_host_secs)
                .unwrap_or_else(|| {
                    start_within_window(window_start_ms, Utc::now().timestamp_millis(), frame_rate)
                });
            NativeStartAck::Started {
                started_at_ms,
                uncertainty_ms,
            }
        }
        _ => NativeStartAck::Failed(
            "This recorder can't confirm when it started, so it can't take a bounded recording."
                .into(),
        ),
    }
}

#[cfg(target_os = "macos")]
async fn confirm_native_recording_started(
    app: &AppHandle,
    state: &State<'_, NativeFullscreenRecordingState>,
    info: NativeFullscreenStartInfo,
    window_start_ms: i64,
    server_url: Option<&str>,
    has_camera: bool,
) -> Result<NativeFullscreenStartInfo, String> {
    let safe_id = sanitize_recording_id(&info.recording_id);
    let deadline = Instant::now() + NATIVE_START_ACK_TIMEOUT;
    let failure = loop {
        {
            let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
            let Some(session) = guard
                .as_mut()
                .filter(|session| session.restart.safe_id == safe_id)
            else {
                return Err(NATIVE_START_CANCELLED.into());
            };
            match native_start_ack(session, window_start_ms) {
                NativeStartAck::Started {
                    started_at_ms,
                    uncertainty_ms,
                } => {
                    session.started_at_ms = started_at_ms;
                    session.start_uncertainty_ms = uncertainty_ms;
                    persist_active_recording_intent(
                        session,
                        &info.recording_id,
                        server_url,
                        has_camera,
                    );
                    return Ok(NativeFullscreenStartInfo {
                        started_at_ms,
                        start_uncertainty_ms: uncertainty_ms,
                        ..info
                    });
                }
                NativeStartAck::Failed(error) => break error,
                NativeStartAck::Pending if Instant::now() >= deadline => {
                    break format!(
                        "The native recorder didn't confirm it started within {} seconds.",
                        NATIVE_START_ACK_TIMEOUT.as_secs()
                    );
                }
                NativeStartAck::Pending => {}
            }
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    };
    let unconfirmed = {
        let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
        if guard
            .as_ref()
            .is_some_and(|session| session.restart.safe_id == safe_id)
        {
            let report = lock_take_teardowns(&state.take_teardowns).begin(&safe_id);
            guard.take().map(|session| (session, report))
        } else {
            None
        }
    };
    if let Some((mut session, report)) = unconfirmed {
        if let Err(error) = ensure_camera_bubble_capture_preference_restored(
            app,
            state,
            Some(session.restart.alignment_generation),
        ) {
            eprintln!(
                "[clips-tray] could not restore camera privacy after a failed start: {error}"
            );
        }
        terminate_screencapture_child_before_detach(&mut session);
        if let Err(error) = join_discard(spawn_detached_discard(session, Some(report))).await {
            return Err(format!("{error} The start had failed first: {failure}"));
        }
    }
    Err(failure)
}

async fn join_discard(discard: std::thread::JoinHandle<Result<(), String>>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || discard.join())
        .await
        .map_err(|error| format!("{NATIVE_TEARDOWN_UNCONFIRMED}: the cancel task failed: {error}"))?
        .map_err(|_| format!("{NATIVE_TEARDOWN_UNCONFIRMED}: the discard worker panicked."))?
}

fn spawn_native_duration_watchdog(
    app: AppHandle,
    recording_id: String,
    max_duration_ms: Option<u64>,
    server_url: Option<String>,
    auth_token: Option<String>,
    cookie: Option<String>,
    local_only: bool,
    has_audio: bool,
    has_camera: bool,
    upload_mode: Option<String>,
) {
    let Some(max_duration_ms) = max_duration_ms else {
        return;
    };
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(max_duration_ms)).await;
        let state = app.state::<NativeFullscreenRecordingState>();
        let safe_id = sanitize_recording_id(&recording_id);
        let claimed = state
            .inner
            .lock()
            .map(|guard| {
                let active = guard
                    .as_ref()
                    .is_some_and(|session| session.restart.safe_id == safe_id);
                if active {
                    record_watchdog_stop(&state, &safe_id, WatchdogStop::Pending);
                }
                active
            })
            .unwrap_or(false);
        if !claimed {
            return;
        }
        eprintln!(
            "[clips-tray] native recording duration watchdog stopping {recording_id} after {max_duration_ms}ms"
        );
        let stop = if local_only || server_url.as_deref().is_none_or(str::is_empty) {
            WatchdogStop::Saved(
                stop_and_save_take(
                    app.clone(),
                    state.clone(),
                    recording_id.clone(),
                    "desktop".to_string(),
                    Some(recording_id.clone()),
                )
                .await,
            )
        } else {
            WatchdogStop::Uploaded(
                stop_and_upload_take(
                    app.clone(),
                    state.clone(),
                    server_url.unwrap_or_default(),
                    recording_id.clone(),
                    auth_token,
                    cookie,
                    upload_mode,
                    has_audio,
                    has_camera,
                    Some(recording_id.clone()),
                )
                .await,
            )
        };
        let error = match &stop {
            WatchdogStop::Saved(Err(error)) | WatchdogStop::Uploaded(Err(error)) => Some(error),
            _ => None,
        };
        if let Some(error) = error {
            eprintln!(
                "[clips-tray] native recording duration watchdog failed for {recording_id}: {error}"
            );
        }
        if error.is_some_and(|error| error.starts_with(NATIVE_OWNERSHIP_CHANGED)) {
            forget_watchdog_stop(&state, &safe_id);
        } else {
            record_watchdog_stop(&state, &safe_id, stop);
        }
    });
}

#[tauri::command]
pub async fn native_fullscreen_recording_stop_and_upload(
    app: AppHandle,
    state: State<'_, NativeFullscreenRecordingState>,
    server_url: String,
    recording_id: String,
    auth_token: Option<String>,
    cookie: Option<String>,
    upload_mode: Option<String>,
    has_audio: bool,
    has_camera: bool,
    expected_recording_id: Option<String>,
) -> Result<NativeFullscreenUploadResult, String> {
    let watchdog_id = expected_recording_id.as_deref().map(sanitize_recording_id);
    if let Some(outcome) =
        watchdog_upload_outcome(take_watchdog_stop(&state, watchdog_id.as_deref()).await)
    {
        return outcome;
    }
    let result = stop_and_upload_take(
        app,
        state.clone(),
        server_url,
        recording_id,
        auth_token,
        cookie,
        upload_mode,
        has_audio,
        has_camera,
        expected_recording_id,
    )
    .await;
    if result
        .as_ref()
        .is_err_and(|error| error.starts_with(NATIVE_OWNERSHIP_CHANGED))
    {
        if let Some(outcome) =
            watchdog_upload_outcome(take_watchdog_stop(&state, watchdog_id.as_deref()).await)
        {
            return outcome;
        }
    }
    result
}

const NATIVE_TAKE_SAVED_LOCALLY: &str = "native_take_saved_locally";

/// What an upload stop returns for a take its duration watchdog already
/// ended. A take the watchdog kept on disk has nothing left to upload, so
/// that outcome is final rather than a cue to retry an empty native slot.
fn watchdog_upload_outcome(
    stop: Option<WatchdogStop>,
) -> Option<Result<NativeFullscreenUploadResult, String>> {
    match stop? {
        WatchdogStop::Uploaded(outcome) => Some(outcome),
        WatchdogStop::Saved(Ok(saved)) => Some(Err(format!(
            "{NATIVE_TAKE_SAVED_LOCALLY}: The take reached its time limit and was saved on this device in {} instead of uploading.",
            saved.folder_path
        ))),
        WatchdogStop::Saved(Err(error)) => Some(Err(format!(
            "{NATIVE_TAKE_SAVED_LOCALLY}: The take reached its time limit, and saving it on this device failed: {error}"
        ))),
        WatchdogStop::Pending => None,
    }
}

async fn stop_and_upload_take(
    app: AppHandle,
    state: State<'_, NativeFullscreenRecordingState>,
    server_url: String,
    recording_id: String,
    auth_token: Option<String>,
    cookie: Option<String>,
    upload_mode: Option<String>,
    has_audio: bool,
    has_camera: bool,
    expected_recording_id: Option<String>,
) -> Result<NativeFullscreenUploadResult, String> {
    let stop_requested_at = Instant::now();
    let upload_mode = NativeUploadMode::from_option(upload_mode);
    emit_native_upload_progress(
        &app,
        &recording_id,
        "finalizing",
        "Optimizing clip",
        None,
        None,
    );
    let StoppedSession {
        mut session,
        duration_ms,
        stop_outcome,
        consolidate_outcome,
        multi_segment,
    } = take_and_finalize_active_session(
        &state,
        expected_recording_id.as_deref(),
        stop_requested_at,
        |_session| {
            let _ = app.emit("clips:native-recording-finalized", &recording_id);
        },
    )?;

    #[cfg(target_os = "macos")]
    restore_camera_bubble_alignment(&app, &state, Some(session.restart.alignment_generation));

    let _ = crate::clips::close_bubble(app.clone()).await;
    clear_recording_active(&app);

    if multi_segment {
        if let Err(merge_err) = &consolidate_outcome {
            let mut saved = match saved_recording_from_segments(
                &session,
                &server_url,
                &recording_id,
                duration_ms,
                has_audio,
                has_camera,
            ) {
                Ok(saved) => saved,
                Err(error) => {
                    remove_empty_recording_artifacts(&session);
                    return Err(error);
                }
            };
            saved.last_error = Some(match &stop_outcome {
                Err(stop_err) => {
                    format!("{stop_err}. Segment consolidation failed: {merge_err}")
                }
                Ok(()) => merge_err.clone(),
            });
            write_saved_recording_metadata(&app, &saved)?;
            emit_native_upload_progress(&app, &recording_id, "failed", "Upload paused", None, None);
            let error = format!(
                "{merge_err}. The raw clip segments were saved locally and can be retried from the Clips menu."
            );
            emit_native_upload_finished(
                &app,
                &server_url,
                &recording_id,
                false,
                Some(error.clone()),
                Some(&saved.file_path),
            );
            return Err(error);
        }
    }

    let mut saved = match saved_recording_from_session(
        &session,
        &server_url,
        &recording_id,
        duration_ms,
        has_audio,
        has_camera,
    ) {
        Ok(saved) => saved,
        Err(error) => {
            remove_empty_recording_artifacts(&session);
            return Err(error);
        }
    };
    if capture_teardown_pending() {
        let error = "Native recording teardown could not be confirmed; the local backup was kept."
            .to_string();
        saved.last_error = Some(error.clone());
        saved.last_attempt_at = Some(now_iso());
        saved.retry_count = saved.retry_count.saturating_add(1);
        write_saved_recording_metadata(&app, &saved)?;
        emit_native_upload_progress(&app, &recording_id, "failed", "Upload paused", None, None);
        emit_native_upload_finished(
            &app,
            &server_url,
            &recording_id,
            false,
            Some(error.clone()),
            Some(&saved.file_path),
        );
        return Err(error);
    }
    let stop_error = stop_outcome.err();
    if let Some(stop_err) = &stop_error {
        if stop_err.starts_with(CAPTURE_FINALIZE_INCOMPLETE_PREFIX) {
            saved.last_error = Some(stop_err.clone());
            write_saved_recording_metadata(&app, &saved)?;
            emit_native_upload_progress(&app, &recording_id, "failed", "Upload paused", None, None);
            let error = format!(
                "{stop_err}. The clip was saved locally and can be retried from the Clips menu."
            );
            emit_native_upload_finished(
                &app,
                &server_url,
                &recording_id,
                false,
                Some(error.clone()),
                Some(&saved.file_path),
            );
            return Err(error);
        }
        saved.last_error = Some(stop_err.clone());
        let is_definitive = stop_err.contains("finalization callback failed");
        match mp4_has_moov(&saved.file_path) {
            Some(false) => {
                if is_definitive {
                    saved.corrupt = true;
                    eprintln!(
                        "[clips-tray] recording marked corrupt: definitive finalize error + missing moov atom"
                    );
                } else {
                    eprintln!(
                        "[clips-tray] native stop reported an error and MP4 is missing moov; saving for retry"
                    );
                }
                write_saved_recording_metadata(&app, &saved)?;
                emit_native_upload_progress(
                    &app,
                    &recording_id,
                    "failed",
                    "Upload paused",
                    None,
                    None,
                );
                let suffix = if saved.corrupt {
                    "The local file is incomplete and cannot be recovered. Discard it from the Clips menu and record again."
                } else {
                    "The clip was saved locally and can be retried from the Clips menu."
                };
                let error = format!("{stop_err}. {suffix}");
                emit_native_upload_finished(
                    &app,
                    &server_url,
                    &recording_id,
                    false,
                    Some(error.clone()),
                    Some(&saved.file_path),
                );
                return Err(error);
            }
            Some(true) => {
                eprintln!(
                    "[clips-tray] native stop reported an error but MP4 metadata is present; continuing upload: {stop_err}"
                );
            }
            None => {
                eprintln!(
                    "[clips-tray] native stop reported an error and MP4 metadata could not be verified; continuing upload: {stop_err}"
                );
            }
        }
    } else if mp4_has_moov(&saved.file_path) == Some(false) {
        saved.last_error = Some(
            "Recorded MP4 is missing playback metadata. Please retry the recording.".to_string(),
        );
        eprintln!("[clips-tray] recording missing moov after Ok stop outcome (likely finalize timeout) — saving as retryable, skipping upload");
        write_saved_recording_metadata(&app, &saved)?;
        emit_native_upload_progress(&app, &recording_id, "failed", "Upload paused", None, None);
        let error =
            "Recorded MP4 is missing playback metadata. Please retry the recording.".to_string();
        emit_native_upload_finished(
            &app,
            &server_url,
            &recording_id,
            false,
            Some(error.clone()),
            Some(&saved.file_path),
        );
        return Err(error);
    }
    write_saved_recording_metadata(&app, &saved)?;
    emit_native_upload_progress(
        &app,
        &recording_id,
        "preparing",
        "Optimizing clip",
        None,
        None,
    );

    #[cfg(target_os = "macos")]
    eprintln!(
        "[live-upload] stop_and_upload for {recording_id}: live_upload_active={} had_live_upload={} custom_pipeline={}",
        session.live_upload.is_some(),
        session.had_live_upload,
        session.custom_pipeline
    );

    #[cfg(target_os = "macos")]
    if let Some(live) = session.live_upload.take() {
        let verified_duration_ms = match probe_local_media_duration_ms(&saved.file_path) {
            Ok(media_duration_ms)
                if media_durations_materially_match(duration_ms, media_duration_ms) =>
            {
                media_duration_ms
            }
            Ok(media_duration_ms) => {
                let error = format!(
                    "Clip may be incomplete. The local media duration ({media_duration_ms} ms) did not match the recorded duration ({duration_ms} ms)."
                );
                live.ctrl.cancelled.store(true, Ordering::SeqCst);
                let _ = live.result_rx.await;
                saved.last_attempt_at = Some(now_iso());
                saved.last_error = Some(error.clone());
                saved.retry_count = saved.retry_count.saturating_add(1);
                let _ = write_saved_recording_metadata(&app, &saved);
                emit_native_upload_progress(
                    &app,
                    &recording_id,
                    "failed",
                    "Upload paused",
                    None,
                    None,
                );
                let error = format!(
                    "{error} The clip was saved locally and can be retried from the Clips menu."
                );
                emit_native_upload_finished(
                    &app,
                    &server_url,
                    &recording_id,
                    false,
                    Some(error.clone()),
                    Some(&saved.file_path),
                );
                return Err(error);
            }
            Err(probe_error) => {
                let error = format!(
                    "Clip may be incomplete. The local media duration could not be verified ({probe_error})."
                );
                live.ctrl.cancelled.store(true, Ordering::SeqCst);
                let _ = live.result_rx.await;
                saved.last_attempt_at = Some(now_iso());
                saved.last_error = Some(error.clone());
                saved.retry_count = saved.retry_count.saturating_add(1);
                let _ = write_saved_recording_metadata(&app, &saved);
                emit_native_upload_progress(
                    &app,
                    &recording_id,
                    "failed",
                    "Upload paused",
                    None,
                    None,
                );
                let error = format!(
                    "{error} The clip was saved locally and can be retried from the Clips menu."
                );
                emit_native_upload_finished(
                    &app,
                    &server_url,
                    &recording_id,
                    false,
                    Some(error.clone()),
                    Some(&saved.file_path),
                );
                return Err(error);
            }
        };
        eprintln!(
            "[live-upload] stop: signalling finalize for {recording_id} (measured_duration_ms={verified_duration_ms})"
        );
        emit_native_upload_progress(
            &app,
            &recording_id,
            "uploading",
            "Uploading clip",
            None,
            None,
        );
        live.ctrl
            .duration_ms
            .store(verified_duration_ms as u64, Ordering::SeqCst);
        *live
            .ctrl
            .capture_metadata
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = Some(native_capture_metadata_json(
            session.restart.frame_rate,
            session.width,
            session.height,
            Some(session.started_at_ms),
            Some(session.start_uncertainty_ms),
        ));
        live.ctrl.finalize.store(true, Ordering::SeqCst);
        let result = match live.result_rx.await {
            Ok(inner) => inner,
            Err(_) => Err("live upload task ended unexpectedly".to_string()),
        };
        eprintln!(
            "[live-upload] stop: finalize result for {recording_id}: {}",
            match &result {
                Ok(upload) => format!("ok ({} bytes)", upload.bytes),
                Err(e) => format!("error: {e}"),
            }
        );
        return match result {
            Ok(upload) => {
                if !upload.verification_pending {
                    clear_saved_recording_after_success(&app, &saved);
                }
                if let Some(rich) = session.rich_recording.take() {
                    rich.finish(verified_duration_ms as u64);
                }
                emit_native_upload_finished(&app, &server_url, &recording_id, true, None, None);
                Ok(NativeFullscreenUploadResult {
                    recording_id,
                    duration_ms: verified_duration_ms,
                    width: session.width,
                    height: session.height,
                    bytes: upload.bytes,
                    verification_pending: upload.verification_pending,
                })
            }
            Err(err) => {
                saved.last_attempt_at = Some(now_iso());
                saved.last_error = Some(err.clone());
                saved.retry_count = saved.retry_count.saturating_add(1);
                let _ = write_saved_recording_metadata(&app, &saved);
                emit_native_upload_progress(
                    &app,
                    &recording_id,
                    "failed",
                    "Upload paused",
                    None,
                    None,
                );
                let error = format!(
                    "{err}. The clip was saved locally and can be retried from the Clips menu."
                );
                emit_native_upload_finished(
                    &app,
                    &server_url,
                    &recording_id,
                    false,
                    Some(error.clone()),
                    Some(&saved.file_path),
                );
                Err(error)
            }
        };
    }

    let auth_token = auth_token.unwrap_or_default();
    let cookie = cookie.unwrap_or_default();
    if session.had_live_upload {
        if let Err(err) = reset_upload_chunks(
            &server_url,
            &recording_id,
            session.mime_type,
            None,
            None,
            &auth_token,
            &cookie,
        )
        .await
        {
            eprintln!("[live-upload] stop: reset of stale chunks failed for {recording_id}: {err}");
            saved.last_attempt_at = Some(now_iso());
            saved.last_error = Some(err.clone());
            saved.retry_count = saved.retry_count.saturating_add(1);
            let _ = write_saved_recording_metadata(&app, &saved);
            emit_native_upload_progress(&app, &recording_id, "failed", "Upload paused", None, None);
            let error = format!(
                "{err}. The clip was saved locally and can be retried from the Clips menu."
            );
            emit_native_upload_finished(
                &app,
                &server_url,
                &recording_id,
                false,
                Some(error.clone()),
                Some(&saved.file_path),
            );
            return Err(error);
        }
    }

    let artifact = FinalizedNativeArtifact::from_session(&session, duration_ms);
    let result = upload_finalized_native_artifact(
        &app,
        &artifact,
        server_url.clone(),
        recording_id.clone(),
        auth_token,
        cookie,
        upload_mode,
        has_audio,
        has_camera,
    )
    .await;

    match result {
        Ok(result) => {
            clear_native_upload_retry_cancelled(&recording_id);
            if !result.verification_pending {
                clear_saved_recording_after_success(&app, &saved);
            }
            emit_native_upload_finished(&app, &server_url, &recording_id, true, None, None);
            Ok(result)
        }
        Err(err) => {
            saved.last_attempt_at = Some(now_iso());
            saved.last_error = Some(err.clone());
            saved.retry_count = saved.retry_count.saturating_add(1);
            if is_moov_corrupt_error(&err) {
                saved.corrupt = true;
            }
            let _ = write_saved_recording_metadata(&app, &saved);
            emit_native_upload_progress(&app, &recording_id, "failed", "Upload paused", None, None);
            let error = format!(
                "{err}. The clip was saved locally and can be retried from the Clips menu."
            );
            emit_native_upload_finished(
                &app,
                &server_url,
                &recording_id,
                false,
                Some(error.clone()),
                Some(&saved.file_path),
            );
            Err(error)
        }
    }
}

#[tauri::command]
pub async fn native_fullscreen_recording_stop_and_save(
    app: AppHandle,
    state: State<'_, NativeFullscreenRecordingState>,
    folder_name: String,
    file_role: String,
    expected_recording_id: Option<String>,
) -> Result<NativeFullscreenSaveResult, String> {
    let watchdog_id = expected_recording_id.as_deref().map(sanitize_recording_id);
    if let Some(WatchdogStop::Saved(outcome)) =
        take_watchdog_stop(&state, watchdog_id.as_deref()).await
    {
        return outcome;
    }
    let result = stop_and_save_take(
        app,
        state.clone(),
        folder_name,
        file_role,
        expected_recording_id,
    )
    .await;
    if result
        .as_ref()
        .is_err_and(|error| error.starts_with(NATIVE_OWNERSHIP_CHANGED))
    {
        if let Some(WatchdogStop::Saved(outcome)) =
            take_watchdog_stop(&state, watchdog_id.as_deref()).await
        {
            return outcome;
        }
    }
    result
}

async fn stop_and_save_take(
    app: AppHandle,
    state: State<'_, NativeFullscreenRecordingState>,
    folder_name: String,
    file_role: String,
    expected_recording_id: Option<String>,
) -> Result<NativeFullscreenSaveResult, String> {
    let StoppedSession {
        mut session,
        duration_ms,
        stop_outcome,
        consolidate_outcome,
        multi_segment,
    } = take_and_finalize_active_session(
        &state,
        expected_recording_id.as_deref(),
        Instant::now(),
        |_session| {},
    )?;
    #[cfg(target_os = "macos")]
    restore_camera_bubble_alignment(&app, &state, Some(session.restart.alignment_generation));
    #[cfg(target_os = "macos")]
    if let Some(live) = session.live_upload.take() {
        live.ctrl.cancelled.store(true, Ordering::SeqCst);
    }
    let _ = crate::clips::close_bubble(app.clone()).await;
    if let Err(err) = &stop_outcome {
        eprintln!(
            "[clips-tray] native local recording stop reported an error; attempting to save file anyway: {err}"
        );
    }
    if multi_segment {
        if let Err(merge_err) = consolidate_outcome {
            return Err(format!(
                "segment consolidation failed: {merge_err}. The raw segments remain in the pending recordings folder."
            ));
        }
    }
    let is_definitive_finalize_error = stop_outcome
        .as_ref()
        .err()
        .map(|e| e.contains("finalization callback failed"))
        .unwrap_or(false);
    if is_definitive_finalize_error {
        if mp4_has_moov(&session.path) == Some(false) {
            eprintln!(
                "[clips-tray] native local recording corrupt (finalize error + missing moov) — not exporting"
            );
            let _ = std::fs::remove_file(&session.path);
            return Err(
                "Recorded file is corrupted — the video is incomplete and cannot be saved. \
                 Please record again."
                    .into(),
            );
        }
    } else if mp4_has_moov(&session.path) == Some(false) {
        eprintln!(
            "[clips-tray] native local recording has no moov after finalize; exporting anyway so user can access the file"
        );
    }

    let artifact = FinalizedNativeArtifact::from_session(&session, duration_ms);
    save_finalized_native_artifact_to_local_export(&app, &artifact, &folder_name, &file_role)
}

pub(crate) fn kill_active_screencapture_child(state: &NativeFullscreenRecordingState) {
    let Ok(mut guard) = lock_settled_session(state) else {
        return;
    };
    if let Some(session) = guard.as_mut() {
        if let Some(NativeFullscreenBackend::Screencapture { child, .. }) = session.backend.as_mut()
        {
            if matches!(child.try_wait(), Ok(None)) {
                let _ = child.kill();
                let _ = child.wait();
            }
        }
    }
}

/// Quitting: static state is never dropped and the quit may skip destructors,
/// so a rich recording's tap, second stream and uploaders are stopped here and
/// its folder deleted, and so is every tracks folder of a recording already
/// stopped, whose tracks wait or send in the background. Nothing would send
/// their tracks after this run.
#[cfg(target_os = "macos")]
pub(crate) fn stop_rich_recording_on_exit(state: &NativeFullscreenRecordingState) {
    let rich = state
        .inner
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .as_mut()
        .and_then(|session| session.rich_recording.take());
    if let Some(rich) = rich {
        rich.quit();
    }
    rich_recording::remove_tracks_folders_in_use();
}

/// Deletes the tracks folders earlier runs left beside their recordings, on a
/// thread of its own.
#[cfg(target_os = "macos")]
pub(crate) fn remove_leftover_rich_tracks(app: &AppHandle) {
    let dir = match pending_uploads_dir(app) {
        Ok(dir) => dir,
        Err(error) => {
            eprintln!("[rich-tracks] leftover tracks folders not checked: {error}");
            return;
        }
    };
    let pid = std::process::id();
    let spawned = std::thread::Builder::new()
        .name("clips-rich-tracks-sweep".into())
        .spawn(move || {
            rich_recording::remove_leftover_tracks_folders(&dir, pid);
        });
    if let Err(error) = spawned {
        eprintln!("[rich-tracks] leftover tracks folders not checked: {error}");
    }
}

fn terminate_screencapture_child_before_detach(session: &mut NativeFullscreenSession) {
    let stops_child = match session.finalizing.as_ref() {
        Some(pending) => pending.stops_child,
        None => matches!(
            session.backend.as_ref(),
            Some(NativeFullscreenBackend::Screencapture { .. })
        ),
    };
    if !stops_child {
        return;
    }
    if let Err(err) = finalize_active_backend(session, false) {
        eprintln!("[clips-tray] cancel: screencapture stop before detach failed: {err}");
    }
}

#[tauri::command]
pub async fn native_fullscreen_recording_cancel(
    app: AppHandle,
    state: State<'_, NativeFullscreenRecordingState>,
    preserve_display_override: Option<bool>,
    preserve_window_override: Option<bool>,
    expected_recording_id: Option<String>,
    confirm_teardown: Option<bool>,
) -> Result<(), String> {
    let expected_safe_id = expected_recording_id.as_deref().map(sanitize_recording_id);
    let mut camera_restore_error = None;
    let mut teardown_report = None;
    let mut earlier_teardown = None;
    let mut take_was_starting = false;
    let session = match expected_safe_id.as_deref() {
        Some(expected) => {
            let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
            {
                let mut fence = lock_start_fence(&state.start_fence);
                take_was_starting = fence.is_starting(Some(expected));
                fence.cancel(expected);
            }
            let mut teardowns = lock_take_teardowns(&state.take_teardowns);
            if guard
                .as_ref()
                .is_some_and(|session| session.restart.safe_id == expected)
            {
                teardown_report = Some(teardowns.begin(expected));
                guard.take()
            } else {
                earlier_teardown = teardowns.outcome(expected);
                None
            }
        }
        None => {
            let cancelled_generation = state.warm_generation.fetch_add(1, Ordering::SeqCst);
            #[cfg(target_os = "macos")]
            if let Err(error) = ensure_camera_bubble_capture_preference_restored(
                &app,
                &state,
                Some(cancelled_generation),
            ) {
                camera_restore_error = Some(error);
            }
            let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
            if guard.as_ref().is_some_and(|session| {
                should_discard_cancelled_native_session(session, cancelled_generation)
            }) {
                guard.take()
            } else {
                None
            }
        }
    };
    let ended_take = session.is_some();
    let discard = session.map(|mut session| {
        #[cfg(target_os = "macos")]
        if let Err(error) = ensure_camera_bubble_capture_preference_restored(
            &app,
            &state,
            Some(session.restart.alignment_generation),
        ) {
            camera_restore_error.get_or_insert(error);
        }
        eprintln!(
            "[clips-tray] cancel: detaching discard for {}",
            session.path.display()
        );
        terminate_screencapture_child_before_detach(&mut session);
        spawn_detached_discard(session, teardown_report.take())
    });
    if confirm_teardown.unwrap_or(false) {
        if let Some(discard) = discard {
            join_discard(discard).await?;
        } else if let Some(teardown) = earlier_teardown {
            await_take_teardown(teardown).await?;
        }
        let starting =
            || lock_start_fence(&state.start_fence).is_starting(expected_safe_id.as_deref());
        // A start this cancels hands its capture stream to a bounded stop worker,
        // so that worker gets the same window before the teardown counts as
        // unconfirmed and fences every later start.
        if !wait_until_clear(
            || starting() || capture_teardown_pending(),
            Duration::from_secs(5),
        )
        .await
        {
            return Err(format!(
                "{NATIVE_TEARDOWN_UNCONFIRMED}. Wait a moment and try again; if this keeps happening, quit and reopen Clips."
            ));
        }
    }
    let clears_selection =
        cancel_clears_selection(expected_safe_id.is_some(), ended_take, take_was_starting);
    if clears_selection && !preserve_display_override.unwrap_or(false) {
        crate::state::SelectedRecordingDisplay::set(&app, None);
    }
    if clears_selection && !preserve_window_override.unwrap_or(false) {
        crate::state::SelectedRecordingWindow::set(&app, None);
    }
    camera_restore_error.map_or(Ok(()), Err)
}

/// A named cancel clears the picked screen and window only for a take it
/// actually ended, so a late cancel for an old take never clears what a newer
/// take relies on.
fn cancel_clears_selection(named: bool, ended_take: bool, take_was_starting: bool) -> bool {
    !named || ended_take || take_was_starting
}

fn should_discard_cancelled_native_session(
    session: &NativeFullscreenSession,
    cancelled_generation: u64,
) -> bool {
    session.pending_recording_output || session.restart.alignment_generation == cancelled_generation
}

fn should_reuse_warmed_native_session(
    session: &NativeFullscreenSession,
    recording_id: &str,
    generation: u64,
    include_camera_overlay: bool,
    selected_window_id: Option<u32>,
    frame_rate: u32,
    bounded: bool,
) -> bool {
    let selected_window_camera_capture = include_camera_overlay
        && (selected_window_id.is_some() || session.restart.target_window_id.is_some());
    !bounded
        && session.pending_recording_output
        && session.restart.alignment_generation == generation
        && session.restart.safe_id == recording_id
        && session.restart.include_camera_overlay == include_camera_overlay
        && session.restart.target_window_id == selected_window_id
        && session.restart.frame_rate == frame_rate
        && !selected_window_camera_capture
}

#[tauri::command]
pub async fn native_fullscreen_recording_pause(
    app: AppHandle,
    state: State<'_, NativeFullscreenRecordingState>,
) -> Result<(), String> {
    let mut guard = lock_settled_session(&state)?;
    let session = guard
        .as_mut()
        .ok_or_else(|| "No native full-screen recording is active.".to_string())?;
    if let Some(error) = session.pause_failure.as_deref() {
        return Err(format!(
            "Recording pause needs recovery before another pause can be requested: {error}"
        ));
    }
    if session.paused_at.is_some() {
        return Ok(());
    }
    eprintln!(
        "[clips-tray] pause requested for {}: segment #{} ran {}ms",
        session.restart.safe_id,
        session.restart.segment_counter,
        session.current_segment_started_at.elapsed().as_millis()
    );

    #[cfg(target_os = "macos")]
    {
        let soft_paused =
            if let Some(NativeFullscreenBackend::CustomScreenCaptureKit {
                resume, writer, ..
            }) = session.backend.as_ref()
            {
                if writer.segmented() && writer.is_started() {
                    resume.pause()?;
                    true
                } else {
                    false
                }
            } else {
                false
            };
        if soft_paused {
            let generation = session.restart.alignment_generation;
            return finish_soft_pause(session, || {
                ensure_camera_bubble_capture_preference_restored(&app, &state, Some(generation))
            });
        }
    }

    #[cfg(target_os = "macos")]
    if let Some(live) = session.live_upload.take() {
        eprintln!(
            "[clips-tray] pause: abandoning live upload for {} (recording becomes multi-segment)",
            session.restart.safe_id
        );
        live.ctrl.cancelled.store(true, Ordering::SeqCst);
    }
    #[cfg(target_os = "macos")]
    if let Some(rich) = session.rich_recording.take() {
        rich.abandon("the recording lost its live upload when it paused");
    }
    if session.backend.is_none() {
        #[cfg(target_os = "macos")]
        restore_camera_bubble_after_restart_failure(&app, &state, &session.restart);
        return Err(mark_pause_failure(
            session,
            "Unable to pause recording safely: the capture backend is unavailable; the local recording was retained for recovery.",
        ));
    }
    let pause_started = recording_end_at(session, Instant::now());
    session.paused_at = Some(pause_started);
    let Some((mut guard, stop_outcome)) = finalize_segment_unlocked(&state, guard) else {
        return Err("No native full-screen recording is active.".to_string());
    };
    let session = guard
        .as_mut()
        .ok_or_else(|| "No native full-screen recording is active.".to_string())?;
    #[cfg(target_os = "macos")]
    {
        restore_camera_bubble_after_restart_failure(&app, &state, &session.restart);
        if let Err(error) = ensure_camera_bubble_capture_preference_restored(
            &app,
            &state,
            Some(session.restart.alignment_generation),
        ) {
            return Err(mark_pause_failure(
                session,
                format!("Unable to restore camera privacy after pausing: {error}"),
            ));
        }
    }
    if let Err(err) = &stop_outcome {
        eprintln!("[clips-tray] pause finalize reported an error: {err}");
        return Err(mark_pause_failure(
            session,
            format!(
                "Unable to pause recording safely: {err}. The local recording was retained for recovery."
            ),
        ));
    }
    if recover_from_unusable_current_segment(session, "pause", false, pause_started) {
        return Err(mark_pause_failure(
            session,
            "Unable to pause recording safely: the current segment was unusable; earlier local segments were retained for recovery.",
        ));
    }
    if !session
        .segments
        .last()
        .is_some_and(|path| playable_recording_file(path, session.mime_type))
    {
        return Err(mark_pause_failure(
            session,
            "Unable to pause recording safely: no usable local segment was finalized; the recording was retained for recovery.",
        ));
    }
    let current_segment_bytes = session
        .segments
        .last()
        .and_then(|path| std::fs::metadata(path).ok())
        .map(|meta| meta.len());
    eprintln!(
        "[clips-tray] paused {}: {} segment(s) on disk, finalized segment size={:?} bytes",
        session.restart.safe_id,
        session.segments.len(),
        current_segment_bytes
    );
    Ok(())
}

#[tauri::command]
pub async fn native_fullscreen_recording_resume(
    app: AppHandle,
    state: State<'_, NativeFullscreenRecordingState>,
) -> Result<(), String> {
    let mut guard = lock_settled_session(&state)?;
    let session = guard
        .as_mut()
        .ok_or_else(|| "No native full-screen recording is active.".to_string())?;
    if let Some(error) = session.pause_failure.as_deref() {
        return Err(format!(
            "Cannot resume recording after pause failed: {error} Stop recording to preserve the local take."
        ));
    }
    let Some(paused_at) = session.paused_at else {
        return Ok(());
    };

    #[cfg(target_os = "macos")]
    {
        let resumed_at = Instant::now();
        let paused_for = resumed_at.saturating_duration_since(paused_at);
        let soft_resumed =
            if let Some(NativeFullscreenBackend::CustomScreenCaptureKit {
                resume, writer, ..
            }) = session.backend.as_ref()
            {
                if writer.segmented() && writer.is_started() {
                    if session.restart.include_camera_overlay {
                        if let Some(target_window_id) = session.restart.target_window_id {
                            if let Err(error) = align_camera_bubble_to_selected_window_while(
                                &app,
                                &state,
                                target_window_id,
                                session.restart.alignment_generation,
                                RestoreRetryBehavior::Preserve,
                                || true,
                            ) {
                                restore_camera_bubble_after_restart_failure(
                                    &app,
                                    &state,
                                    &session.restart,
                                );
                                return Err(error);
                            }
                        }
                    } else if let Err(error) = ensure_camera_bubble_capture_preference_restored(
                        &app,
                        &state,
                        Some(session.restart.alignment_generation),
                    ) {
                        return Err(error);
                    }
                    if let Err(error) = resume.resume(paused_for) {
                        restore_camera_bubble_after_restart_failure(&app, &state, &session.restart);
                        return Err(error);
                    }
                    true
                } else {
                    false
                }
            } else {
                false
            };
        if soft_resumed {
            session.complete_pause(paused_at, resumed_at);
            if let Some(rich) = session.rich_recording.as_mut() {
                rich.resume(paused_for);
            }
            eprintln!(
                "[clips-tray] soft-resumed {} after {}ms paused (single continuous file, paused_total={}ms)",
                session.restart.safe_id,
                paused_for.as_millis(),
                session.paused_duration_until(resumed_at).as_millis()
            );
            return Ok(());
        }
    }

    let restart = session.restart.clone();
    let next_counter = restart.segment_counter.saturating_add(1);
    let extension = native_extension_for_mime_type(session.mime_type);
    let segment_path = segment_path_for(&app, &restart.safe_id, extension, next_counter)?;
    let _ = std::fs::remove_file(&segment_path);
    eprintln!(
        "[clips-tray] resume requested for {}: starting segment #{next_counter} -> {}",
        restart.safe_id,
        segment_path.display()
    );

    #[cfg(target_os = "macos")]
    if let Some(free) = free_disk_bytes(segment_path.parent().unwrap_or(&segment_path)) {
        if free < DISK_SPACE_BLOCK_BYTES {
            return Err(format!(
                "Not enough disk space to resume recording. Free up at least {} and try again (currently {} free).",
                format_mb(DISK_SPACE_BLOCK_BYTES),
                format_mb(free)
            ));
        }
    }

    #[cfg(target_os = "macos")]
    if restart.include_camera_overlay {
        if let Some(target_window_id) = restart.target_window_id {
            if let Err(error) = align_camera_bubble_to_selected_window_while(
                &app,
                &state,
                target_window_id,
                restart.alignment_generation,
                RestoreRetryBehavior::Preserve,
                || true,
            ) {
                restore_camera_bubble_after_restart_failure(&app, &state, &restart);
                return Err(error);
            }
        }
    }

    let backend_result = start_segment_backend(
        &app,
        session.custom_pipeline,
        restart.live_upload_enabled,
        &restart.safe_id,
        restart.include_audio,
        restart.capture_system_audio,
        restart.include_camera_overlay,
        restart.alignment_generation,
        restart.mic_device_id.as_deref(),
        restart.mic_device_label.as_deref(),
        &segment_path,
        restart.target_display_id,
        restart.target_window_id,
        restart.target_window_dimensions,
        restart.capture_region,
        max_long_edge(restart.own_storage),
        restart.frame_rate,
        restart.require_target_display,
    );
    let (backend, _w, _h) = match backend_result {
        Ok(backend) => backend,
        Err(error) => {
            #[cfg(target_os = "macos")]
            restore_camera_bubble_after_restart_failure(&app, &state, &restart);
            return Err(error);
        }
    };
    session.backend = Some(backend);
    session.segments.push(segment_path);
    session.restart.segment_counter = next_counter;
    let resumed_at = Instant::now();
    session.current_segment_started_at = resumed_at;
    session.complete_pause(paused_at, resumed_at);
    eprintln!(
        "[clips-tray] resumed {}: segment #{next_counter} live after {}ms paused (segments={}, paused_total={}ms)",
        restart.safe_id,
        resumed_at.saturating_duration_since(paused_at).as_millis(),
        session.segments.len(),
        session.paused_duration_until(resumed_at).as_millis()
    );
    Ok(())
}

#[tauri::command]
pub async fn native_fullscreen_recording_rotate_segment(
    app: AppHandle,
    state: State<'_, NativeFullscreenRecordingState>,
) -> Result<(), String> {
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, state);
        Ok(())
    }

    #[cfg(target_os = "macos")]
    {
        let guard = state.inner.lock().map_err(|e| e.to_string())?;
        let Some(session) = guard.as_ref() else {
            return Ok(());
        };
        if session.pending_recording_output || session.paused_at.is_some() {
            return Ok(());
        }
        if !matches!(
            session.backend.as_ref(),
            Some(NativeFullscreenBackend::ScreenCaptureKit { .. })
        ) {
            return Ok(());
        }

        rotate_screencapturekit_segment(&app, &state, guard)
    }
}

#[cfg(target_os = "macos")]
fn rotate_screencapturekit_segment<'a>(
    app: &AppHandle,
    state: &'a NativeFullscreenRecordingState,
    guard: MutexGuard<'a, Option<NativeFullscreenSession>>,
) -> Result<(), String> {
    let Some(session) = guard.as_ref() else {
        return Ok(());
    };
    let restart = session.restart.clone();
    let next_counter = restart.segment_counter.saturating_add(1);
    let extension = native_extension_for_mime_type(session.mime_type);
    let segment_path = segment_path_for(app, &restart.safe_id, extension, next_counter)?;
    let _ = std::fs::remove_file(&segment_path);

    if let Some(free) = free_disk_bytes(segment_path.parent().unwrap_or(&segment_path)) {
        if free < DISK_SPACE_BLOCK_BYTES {
            eprintln!(
                "[clips-tray] skipping segment rotation because disk space is low: {} free",
                format_mb(free)
            );
            return Ok(());
        }
    }

    eprintln!(
        "[clips-tray] rotating ScreenCaptureKit recording segment -> {}",
        segment_path.display()
    );
    let rotation_started = recording_end_at(session, Instant::now());
    let Some((mut guard, stop_outcome)) = finalize_segment_unlocked(state, guard) else {
        return Ok(());
    };
    let Some(session) = guard.as_mut() else {
        return Ok(());
    };
    if let Err(err) = &stop_outcome {
        eprintln!("[clips-tray] segment rotation finalize reported an error: {err}");
    }
    recover_from_unusable_current_segment(session, "segment rotation", true, rotation_started);

    let start_result = refuse_if_capture_stop_pending().and_then(|()| {
        if restart.include_camera_overlay {
            if let Some(target_window_id) = restart.target_window_id {
                align_camera_bubble_to_selected_window_while(
                    app,
                    state,
                    target_window_id,
                    restart.alignment_generation,
                    RestoreRetryBehavior::Preserve,
                    || true,
                )?;
            }
        }
        start_screencapturekit_backend_at(
            &app,
            &segment_path,
            restart.include_audio,
            restart.capture_system_audio,
            restart.include_camera_overlay,
            restart.alignment_generation,
            &restart.safe_id,
            restart.mic_device_id.as_deref(),
            restart.mic_device_label.as_deref(),
            restart.target_display_id,
            restart.target_window_id,
            restart.target_window_dimensions,
            restart.capture_region,
            max_long_edge(restart.own_storage),
            false,
            None,
            restart.frame_rate,
            restart.require_target_display,
        )
    });

    let (backend, _, _) = match start_result {
        Ok(result) => result,
        Err(err) => {
            session.paused_at = Some(rotation_started);
            restore_camera_bubble_after_restart_failure(app, state, &restart);
            return Err(format!(
                "ScreenCaptureKit segment rotation paused recording after a finalized checkpoint, but the next segment could not start: {err}"
            ));
        }
    };

    let resumed_at = Instant::now();
    session.backend = Some(backend);
    session.segments.push(segment_path);
    session.restart.segment_counter = next_counter;
    session.current_segment_started_at = resumed_at;
    session.complete_pause(rotation_started, resumed_at);
    Ok(())
}

struct StoppedSession {
    session: NativeFullscreenSession,
    duration_ms: u128,
    stop_outcome: Result<(), String>,
    consolidate_outcome: Result<(), String>,
    multi_segment: bool,
}

fn take_and_finalize_active_session(
    state: &NativeFullscreenRecordingState,
    expected_recording_id: Option<&str>,
    stop_requested_at: Instant,
    on_capture_finalized: impl FnOnce(&NativeFullscreenSession),
) -> Result<StoppedSession, String> {
    let mut session = {
        let mut guard = state.inner.lock().map_err(|e| e.to_string())?;
        if let Some(expected) = expected_recording_id {
            let matches = guard
                .as_ref()
                .is_some_and(|session| session.restart.safe_id == sanitize_recording_id(expected));
            if !matches {
                return Err(format!(
                    "{NATIVE_OWNERSHIP_CHANGED} before stop: {expected}."
                ));
            }
        }
        guard.take()
    }
    .ok_or_else(|| "No native full-screen recording is active.".to_string())?;

    let ended_at = recording_end_at(&session, stop_requested_at);
    if let Some(stop) = &session.disk_monitor_stop {
        stop.store(true, Ordering::Relaxed);
    }
    #[cfg(target_os = "macos")]
    if let Some(rich) = session.rich_recording.as_mut() {
        rich.stop_capture();
    }
    let stop_outcome = finalize_active_backend(&mut session, true);
    recover_from_unusable_current_segment(&mut session, "final stop", false, ended_at);
    println!(
        "[clips-tray] finalize backend done (ok={}); {}",
        stop_outcome.is_ok(),
        describe_recording_path(&session.path)
    );
    on_capture_finalized(&session);
    let consolidate_outcome = consolidate_segments_into_path(&mut session);
    let multi_segment = session.segments.len() > 1;
    if let Err(err) = &consolidate_outcome {
        eprintln!("[clips-tray] segment consolidation failed: {err}");
    }
    eprintln!(
        "[clips-tray] consolidate done (ok={}, segments={}, multi={multi_segment}); {}",
        consolidate_outcome.is_ok(),
        session.segments.len(),
        describe_recording_path(&session.path)
    );
    if session.lost_segment_count > 0 {
        eprintln!(
            "[clips-tray] recovered recording by dropping {} unusable segment(s), approx {}s lost",
            session.lost_segment_count,
            session.lost_segment_duration.as_secs()
        );
    }

    let duration_ms = ended_at
        .saturating_duration_since(session.started_at)
        .saturating_sub(session.paused_duration_until(ended_at))
        .saturating_sub(session.lost_segment_duration)
        .as_millis();
    Ok(StoppedSession {
        session,
        duration_ms,
        stop_outcome,
        consolidate_outcome,
        multi_segment,
    })
}

// Closing and joining segments can take longer than the upload's duration tolerance.
fn recording_end_at(session: &NativeFullscreenSession, requested_at: Instant) -> Instant {
    let stopped_at = session
        .backend
        .as_ref()
        .and_then(stream_ended_at)
        .or_else(|| {
            session
                .finalizing
                .as_ref()
                .map(|pending| pending.stopped_at)
        })
        .map_or(requested_at, |ended_at| ended_at.min(requested_at));
    session
        .paused_at
        .map_or(stopped_at, |paused_at| paused_at.min(stopped_at))
}

/// When macOS ended this backend's stream by itself, so the take isn't measured
/// as longer than the file it saved.
fn stream_ended_at(backend: &NativeFullscreenBackend) -> Option<Instant> {
    match backend {
        #[cfg(target_os = "macos")]
        NativeFullscreenBackend::ScreenCaptureKit { finish, .. } => finish.ended_at(),
        #[cfg(test)]
        NativeFullscreenBackend::TestStream { ended_at, .. } => *ended_at,
        _ => None,
    }
}

fn finalize_active_backend(
    session: &mut NativeFullscreenSession,
    wait_for_finalize: bool,
) -> Result<(), String> {
    if let Some(pending) = session.finalizing.take() {
        return pending.wait();
    }
    let Some(mut backend) = session.backend.take() else {
        return Ok(());
    };
    stop_native_recording(&mut backend, wait_for_finalize)
}

fn finalize_segment_unlocked<'a>(
    state: &'a NativeFullscreenRecordingState,
    mut guard: MutexGuard<'a, Option<NativeFullscreenSession>>,
) -> Option<(
    MutexGuard<'a, Option<NativeFullscreenSession>>,
    Result<(), String>,
)> {
    let session = guard.as_mut()?;
    let stopped_at = recording_end_at(session, Instant::now());
    let Some(mut backend) = session.backend.take() else {
        return Some((guard, Ok(())));
    };
    let pending = Arc::new(SegmentFinalize::new(
        matches!(backend, NativeFullscreenBackend::Screencapture { .. }),
        stopped_at,
    ));
    session.finalizing = Some(Arc::clone(&pending));
    drop(guard);
    let outcome = stop_native_recording(&mut backend, true);
    drop(backend);
    let mut guard = state.inner.lock().unwrap_or_else(PoisonError::into_inner);
    pending.finish(outcome.clone());
    let session = guard.as_mut().filter(|session| {
        session
            .finalizing
            .as_ref()
            .is_some_and(|current| Arc::ptr_eq(current, &pending))
    })?;
    session.finalizing = None;
    Some((guard, outcome))
}

fn lock_settled_session(
    state: &NativeFullscreenRecordingState,
) -> Result<MutexGuard<'_, Option<NativeFullscreenSession>>, String> {
    let mut waited_on_take: Option<(String, Instant)> = None;
    loop {
        let guard = state.inner.lock().map_err(|e| e.to_string())?;
        if let Some((safe_id, started_at)) = &waited_on_take {
            if !guard.as_ref().is_some_and(|session| {
                session.restart.safe_id == *safe_id && session.started_at == *started_at
            }) {
                return Err("No native full-screen recording is active.".to_string());
            }
        }
        let in_flight = guard.as_ref().and_then(|session| {
            session
                .finalizing
                .clone()
                .map(|pending| (pending, session.restart.safe_id.clone(), session.started_at))
        });
        let Some((pending, safe_id, started_at)) = in_flight else {
            return Ok(guard);
        };
        waited_on_take = Some((safe_id, started_at));
        drop(guard);
        let _ = pending.wait();
    }
}

#[cfg(test)]
mod segment_finalize_tests {
    use super::detached_discard_tests::hardware_free_session;
    use super::*;

    #[test]
    fn a_finalize_slower_than_the_first_wait_is_still_saved() {
        let mut waited = Duration::ZERO;
        let outcome = wait_for_slow_finalize(|timeout| {
            waited += timeout;
            (waited >= Duration::from_secs(45)).then_some("saved")
        });

        assert_eq!(outcome, Some("saved"));
    }

    #[test]
    fn a_finalize_that_never_lands_is_given_up_after_two_minutes() {
        let mut waited = Duration::ZERO;
        let outcome = wait_for_slow_finalize(|timeout| {
            waited += timeout;
            None::<()>
        });

        assert_eq!(outcome, None);
        assert_eq!(waited, Duration::from_secs(120));
    }

    #[cfg(unix)]
    fn session_saving_until_released(
        name: &str,
        exit_code: u8,
    ) -> (
        NativeFullscreenRecordingState,
        std::process::ChildStdin,
        PathBuf,
    ) {
        use std::io::{BufRead, BufReader};

        let output_path =
            std::env::temp_dir().join(format!("clips-{name}-{}.mov", std::process::id()));
        std::fs::write(&output_path, b"segment").unwrap();
        let mut child = Command::new("sh")
            .args([
                "-c",
                &format!("trap '' INT; echo ready; read _; exit {exit_code}"),
            ])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .unwrap();
        let save_gate = child.stdin.take().unwrap();
        let mut ready = String::new();
        BufReader::new(child.stdout.take().unwrap())
            .read_line(&mut ready)
            .unwrap();
        assert_eq!(ready, "ready\n");
        let mut session = hardware_free_session(output_path.clone(), vec![output_path.clone()]);
        session.backend = Some(NativeFullscreenBackend::Screencapture {
            child,
            output_path: output_path.clone(),
        });
        let state = NativeFullscreenRecordingState::default();
        *state.inner.lock().unwrap() = Some(session);
        (state, save_gate, output_path)
    }

    #[cfg(unix)]
    fn lock_when<'a>(
        state: &'a NativeFullscreenRecordingState,
        save_gate: &mut std::process::ChildStdin,
        failure: &str,
        ready: impl Fn(&NativeFullscreenSession) -> bool,
    ) -> MutexGuard<'a, Option<NativeFullscreenSession>> {
        use std::io::Write;

        let deadline = Instant::now() + Duration::from_secs(10);
        loop {
            if let Ok(guard) = state.inner.try_lock() {
                if guard.as_ref().is_some_and(&ready) {
                    return guard;
                }
            }
            if Instant::now() >= deadline {
                let _ = save_gate.write_all(b"\n");
                panic!("{failure}");
            }
            std::thread::yield_now();
        }
    }

    #[cfg(unix)]
    #[test]
    fn a_slow_save_leaves_the_recording_lock_free_and_resume_waits_for_it() {
        let (state, mut save_gate, output_path) = session_saving_until_released("slow-save", 0);

        std::thread::scope(|scope| {
            let save = scope.spawn(|| {
                finalize_segment_unlocked(&state, state.inner.lock().unwrap()).map(
                    |(guard, outcome)| {
                        let settled = guard
                            .as_ref()
                            .is_some_and(|session| session.finalizing.is_none());
                        (settled, outcome)
                    },
                )
            });
            let guard = lock_when(
                &state,
                &mut save_gate,
                "the recording lock stayed held while the segment saved",
                |session| session.finalizing.is_some(),
            );
            assert!(guard
                .as_ref()
                .is_some_and(|session| session.backend.is_none()));
            drop(guard);
            let resume = scope.spawn(|| {
                lock_settled_session(&state)
                    .unwrap()
                    .as_ref()
                    .is_some_and(|session| session.finalizing.is_none())
            });
            drop(lock_when(
                &state,
                &mut save_gate,
                "resume went ahead without waiting for the save",
                |session| {
                    session
                        .finalizing
                        .as_ref()
                        .is_some_and(|pending| Arc::strong_count(pending) == 3)
                },
            ));
            drop(save_gate);

            assert!(resume.join().unwrap());
            assert_eq!(save.join().unwrap(), Some((true, Ok(()))));
        });
        let _ = std::fs::remove_file(&output_path);
    }

    #[cfg(unix)]
    #[test]
    fn a_pause_waiting_on_a_save_does_not_land_on_the_next_take() {
        let (state, mut save_gate, output_path) = session_saving_until_released("next-take", 0);

        std::thread::scope(|scope| {
            let save = scope
                .spawn(|| finalize_segment_unlocked(&state, state.inner.lock().unwrap()).is_some());
            drop(lock_when(
                &state,
                &mut save_gate,
                "the recording lock stayed held while the segment saved",
                |session| session.finalizing.is_some(),
            ));
            let pause = scope.spawn(|| lock_settled_session(&state).map(|guard| guard.is_some()));
            let mut guard = lock_when(
                &state,
                &mut save_gate,
                "pause went ahead without waiting for the save",
                |session| {
                    session
                        .finalizing
                        .as_ref()
                        .is_some_and(|pending| Arc::strong_count(pending) == 3)
                },
            );
            let cancelled = guard.take();
            *guard = Some(hardware_free_session(
                PathBuf::from("next-take.mp4"),
                Vec::new(),
            ));
            drop(guard);
            drop(save_gate);

            assert_eq!(
                pause.join().unwrap(),
                Err("No native full-screen recording is active.".to_string())
            );
            assert!(!save.join().unwrap());
            drop(cancelled);
        });
        let _ = std::fs::remove_file(&output_path);
    }

    #[cfg(unix)]
    #[test]
    fn stop_takes_over_a_save_in_flight_and_reports_its_outcome() {
        let (state, mut save_gate, output_path) = session_saving_until_released("stop-takeover", 3);

        std::thread::scope(|scope| {
            let save = scope
                .spawn(|| finalize_segment_unlocked(&state, state.inner.lock().unwrap()).is_some());
            let mut taken = lock_when(
                &state,
                &mut save_gate,
                "the recording lock stayed held while the segment saved",
                |session| session.finalizing.is_some(),
            )
            .take()
            .unwrap();
            let stop = scope.spawn(move || {
                let outcome = finalize_active_backend(&mut taken, true);
                (outcome, taken.finalizing.is_none())
            });
            drop(save_gate);

            let (outcome, settled) = stop.join().unwrap();
            assert!(outcome.is_err_and(|error| error.contains("exited unsuccessfully")));
            assert!(settled);
            assert!(!save.join().unwrap());
            assert!(state.inner.lock().unwrap().is_none());
        });
        let _ = std::fs::remove_file(&output_path);
    }

    #[cfg(unix)]
    #[test]
    fn cancel_waits_for_a_screencapture_child_still_saving_before_it_detaches() {
        let (state, mut save_gate, output_path) = session_saving_until_released("cancel-child", 0);

        std::thread::scope(|scope| {
            let save = scope
                .spawn(|| finalize_segment_unlocked(&state, state.inner.lock().unwrap()).is_some());
            let mut taken = lock_when(
                &state,
                &mut save_gate,
                "the recording lock stayed held while the segment saved",
                |session| session.finalizing.is_some(),
            )
            .take()
            .unwrap();
            let pending = Arc::clone(taken.finalizing.as_ref().unwrap());
            let cancel = scope.spawn(move || {
                terminate_screencapture_child_before_detach(&mut taken);
                (
                    taken.finalizing.is_none(),
                    pending.outcome.lock().unwrap().is_some(),
                )
            });
            drop(save_gate);

            assert_eq!(cancel.join().unwrap(), (true, true));
            assert!(!save.join().unwrap());
        });
        let _ = std::fs::remove_file(&output_path);
    }
}

/// The capture pipeline has just soft-paused. Its tracks pause with it before
/// anything else here can fail, or they would keep capturing a recording that
/// is paused.
#[cfg(target_os = "macos")]
fn finish_soft_pause(
    session: &mut NativeFullscreenSession,
    restore_camera_privacy: impl FnOnce() -> Result<(), String>,
) -> Result<(), String> {
    session.paused_at = Some(Instant::now());
    if let Some(rich) = session.rich_recording.as_mut() {
        rich.pause();
    }
    if let Err(error) = restore_camera_privacy() {
        return Err(mark_pause_failure(
            session,
            format!("Unable to restore camera privacy after pausing: {error}"),
        ));
    }
    eprintln!(
        "[clips-tray] soft-paused {} (writer/file/live upload kept alive)",
        session.restart.safe_id
    );
    Ok(())
}

fn mark_pause_failure(session: &mut NativeFullscreenSession, message: impl Into<String>) -> String {
    let message = message.into();
    session.paused_at.get_or_insert_with(Instant::now);
    session.pause_failure = Some(message.clone());
    message
}

fn playable_recording_file(path: &Path, mime_type: &str) -> bool {
    match std::fs::metadata(path) {
        Ok(metadata) if metadata.len() > 0 => {}
        _ => return false,
    }
    if mime_type == MP4_RECORDING_MIME_TYPE || mime_type == QUICKTIME_RECORDING_MIME_TYPE {
        return mp4_has_moov(path) != Some(false);
    }
    true
}

fn recover_from_unusable_current_segment(
    session: &mut NativeFullscreenSession,
    reason: &str,
    allow_empty: bool,
    ended_at: Instant,
) -> bool {
    let Some(current) = session.segments.last().cloned() else {
        return false;
    };
    if playable_recording_file(&current, session.mime_type) {
        return false;
    }
    if !allow_empty && session.segments.len() <= 1 {
        eprintln!(
            "[clips-tray] current recording segment is unusable after {reason}, but no earlier segment exists to recover"
        );
        return false;
    }

    let dropped = session.segments.pop();
    if dropped.as_ref() == Some(&current) {
        let _ = std::fs::remove_file(&current);
        session.lost_segment_count = session.lost_segment_count.saturating_add(1);
        session.lost_segment_duration = session
            .lost_segment_duration
            .checked_add(ended_at.saturating_duration_since(session.current_segment_started_at))
            .unwrap_or(session.lost_segment_duration);
        eprintln!(
            "[clips-tray] dropped unusable recording segment after {reason}; recovered {} earlier segment(s)",
            session.segments.len()
        );
        return true;
    }
    false
}

fn spawn_detached_discard(
    mut session: NativeFullscreenSession,
    report: Option<TakeTeardownReport>,
) -> std::thread::JoinHandle<Result<(), String>> {
    std::thread::spawn(move || {
        let recording_path = session.path.clone();
        let outcome = discard_session_reporting_stop(&mut session)
            .map_err(|error| format!("{NATIVE_TEARDOWN_UNCONFIRMED}: {error}"));
        eprintln!(
            "[clips-tray] cancel: detached discard finished for {}",
            recording_path.display()
        );
        if let Some(report) = report {
            report.send_replace(Some(outcome.clone()));
        }
        outcome
    })
}

fn discard_session(session: &mut NativeFullscreenSession) {
    if let Err(err) = discard_session_reporting_stop(session) {
        eprintln!("[clips-tray] discard: backend finalize failed (cleanup continued): {err}");
    }
}

/// Discards the session's capture and files, then returns the backend's stop
/// failure, since a capture that did not stop may still be recording.
fn discard_session_reporting_stop(session: &mut NativeFullscreenSession) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    if let Some(live) = session.live_upload.take() {
        live.ctrl.cancelled.store(true, Ordering::SeqCst);
    }
    #[cfg(target_os = "macos")]
    if let Some(rich) = session.rich_recording.take() {
        rich.discard();
    }
    if let Some(stop) = &session.disk_monitor_stop {
        stop.store(true, Ordering::Relaxed);
    }
    let stopped = finalize_active_backend(session, false);
    for segment in &session.segments {
        remove_recording_intent(segment);
        let _ = std::fs::remove_file(segment);
    }
    remove_recording_intent(&session.path);
    let _ = std::fs::remove_file(&session.path);
    stopped
}

#[cfg(test)]
mod detached_discard_tests {
    use super::*;

    pub(super) fn hardware_free_session(
        path: PathBuf,
        segments: Vec<PathBuf>,
    ) -> NativeFullscreenSession {
        NativeFullscreenSession {
            backend: None,
            path,
            mime_type: MP4_RECORDING_MIME_TYPE,
            started_at: Instant::now(),
            started_at_ms: 1,
            start_uncertainty_ms: 1,
            width: None,
            height: None,
            segments,
            pause_intervals: Vec::new(),
            current_segment_started_at: Instant::now(),
            lost_segment_duration: Duration::ZERO,
            lost_segment_count: 0,
            paused_at: None,
            pause_failure: None,
            finalizing: None,
            restart: RestartInfo {
                safe_id: "test".to_string(),
                live_upload_enabled: false,
                include_audio: false,
                capture_system_audio: false,
                include_camera_overlay: false,
                alignment_generation: 0,
                mic_captured_in_file: false,
                mic_device_id: None,
                mic_device_label: None,
                segment_counter: 1,
                target_display_id: None,
                require_target_display: false,
                target_window_id: None,
                target_window_dimensions: None,
                capture_region: None,
                own_storage: false,
                frame_rate: 24,
            },
            pending_recording_output: false,
            custom_pipeline: false,
            audio_cleanup_applied: false,
            #[cfg(target_os = "macos")]
            live_upload: None,
            had_live_upload: false,
            #[cfg(target_os = "macos")]
            rich_recording: None,
            disk_monitor_stop: None,
        }
    }

    #[test]
    fn cancel_discards_an_older_warmed_session_after_a_new_warm_advances_generation() {
        let mut session = hardware_free_session(PathBuf::from("warmed.mp4"), Vec::new());
        session.pending_recording_output = true;
        session.restart.alignment_generation = 4;

        assert!(should_discard_cancelled_native_session(&session, 5));
    }

    #[test]
    fn cancel_preserves_an_older_active_session_when_a_new_warm_is_cancelled() {
        let mut session = hardware_free_session(PathBuf::from("active.mp4"), Vec::new());
        session.pending_recording_output = false;
        session.restart.alignment_generation = 4;

        assert!(!should_discard_cancelled_native_session(&session, 5));
        assert!(should_discard_cancelled_native_session(&session, 4));
    }

    #[test]
    fn selected_window_camera_capture_refreshes_the_warmed_crop_after_countdown() {
        let mut session = hardware_free_session(PathBuf::from("warmed.mp4"), Vec::new());
        session.pending_recording_output = true;
        session.restart.safe_id = "test".to_string();
        session.restart.alignment_generation = 4;
        session.restart.include_camera_overlay = true;
        session.restart.target_window_id = Some(12);

        assert!(!should_reuse_warmed_native_session(
            &session,
            "test",
            4,
            true,
            Some(12),
            NATIVE_CAPTURE_FPS,
            false
        ));
    }

    #[test]
    fn a_named_cancel_fences_only_its_own_take() {
        let mut fence = StartFence::default();
        fence.in_flight.push("take-a".to_string());
        fence.in_flight.push("take-b".to_string());
        fence.cancel("take-a");

        assert!(fence.is_cancelled("take-a"));
        assert!(!fence.is_cancelled("take-b"));
        assert!(fence.is_starting(Some("take-b")));
        assert!(fence.is_starting(None));
    }

    #[test]
    fn cancelled_takes_are_remembered_up_to_a_limit() {
        let mut fence = StartFence::default();
        for index in 0..=CANCELLED_START_MEMORY {
            fence.cancel(&format!("take-{index}"));
        }
        fence.cancel("take-1");

        assert!(!fence.is_cancelled("take-0"));
        assert!(fence.is_cancelled("take-1"));
        assert!(fence.is_cancelled(&format!("take-{CANCELLED_START_MEMORY}")));
        assert_eq!(fence.cancelled.len(), CANCELLED_START_MEMORY);
    }

    #[test]
    fn a_start_seen_through_a_window_is_its_midpoint_give_or_take_half_and_a_frame() {
        assert_eq!(start_within_window(1_000, 1_040, 24), (1_020, 20 + 42));
        assert_eq!(start_within_window(1_000, 1_041, 60), (1_020, 21 + 17));
        assert_eq!(start_within_window(1_000, 990, 60), (1_000, 17));
    }

    #[test]
    fn a_warmed_session_is_reused_only_at_the_requested_frame_rate() {
        let mut session = hardware_free_session(PathBuf::from("warmed.mp4"), Vec::new());
        session.pending_recording_output = true;
        session.restart.alignment_generation = 4;
        session.restart.frame_rate = NATIVE_CAPTURE_FPS;

        assert!(should_reuse_warmed_native_session(
            &session,
            "test",
            4,
            false,
            None,
            NATIVE_CAPTURE_FPS,
            false
        ));
        assert!(!should_reuse_warmed_native_session(
            &session,
            "test",
            4,
            false,
            None,
            NATIVE_MOTION_CAPTURE_FPS,
            false
        ));
    }

    #[test]
    fn a_bounded_take_never_reuses_a_warmed_session() {
        let mut session = hardware_free_session(PathBuf::from("warmed.mp4"), Vec::new());
        session.pending_recording_output = true;
        session.restart.alignment_generation = 4;
        session.restart.frame_rate = NATIVE_CAPTURE_FPS;

        assert!(!should_reuse_warmed_native_session(
            &session,
            "test",
            4,
            false,
            None,
            NATIVE_CAPTURE_FPS,
            true
        ));
    }

    #[test]
    fn selected_window_camera_tracker_skips_disposable_warm_streams() {
        assert!(!should_track_selected_window_camera_capture(
            true,
            Some(12),
            true
        ));
        assert!(should_track_selected_window_camera_capture(
            true,
            Some(12),
            false
        ));
        assert!(!should_track_selected_window_camera_capture(
            false,
            Some(12),
            false
        ));
        assert!(!should_track_selected_window_camera_capture(
            true, None, false
        ));
    }

    #[test]
    fn detached_discard_deletes_files_off_the_calling_thread() {
        let root = std::env::temp_dir().join(format!(
            "clips-detached-discard-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&root).unwrap();
        let path = root.join("recording.mp4");
        let segment = root.join("recording-seg2.mp4");
        std::fs::write(&path, b"video").unwrap();
        std::fs::write(&segment, b"video").unwrap();
        std::fs::write(recording_intent_path(&path), b"{}").unwrap();

        let caller_thread = std::thread::current().id();
        let handle = spawn_detached_discard(
            hardware_free_session(path.clone(), vec![segment.clone()]),
            None,
        );
        assert_ne!(handle.thread().id(), caller_thread);
        assert_eq!(handle.join().unwrap(), Ok(()));

        assert!(!path.exists());
        assert!(!segment.exists());
        assert!(!recording_intent_path(&path).exists());

        let _ = std::fs::remove_dir_all(root);
    }

    fn block_on<T>(future: impl std::future::Future<Output = T>) -> T {
        tokio::runtime::Builder::new_current_thread()
            .enable_time()
            .build()
            .unwrap()
            .block_on(future)
    }

    #[test]
    fn a_cancel_waits_out_the_stop_worker_of_the_start_it_ended() {
        let polls = AtomicUsize::new(0);
        assert!(block_on(wait_until_clear(
            || polls.fetch_add(1, Ordering::SeqCst) < 3,
            Duration::from_secs(1),
        )));
        assert!(!block_on(wait_until_clear(
            || true,
            Duration::from_millis(60),
        )));
    }

    #[test]
    fn a_repeated_cancel_reports_the_first_cancels_discard() {
        let mut teardowns = TakeTeardowns::default();
        let report = teardowns.begin("take-a");
        let earlier = teardowns.outcome("take-a").unwrap();
        let handle = spawn_detached_discard(
            hardware_free_session(PathBuf::from("missing-take-a.mp4"), Vec::new()),
            Some(report),
        );

        assert_eq!(block_on(await_take_teardown(earlier)), Ok(()));
        assert_eq!(handle.join().unwrap(), Ok(()));
        assert!(teardowns.outcome("take-b").is_none());
    }

    #[test]
    fn a_repeated_cancel_reports_a_discard_that_never_finished_as_unconfirmed() {
        let mut teardowns = TakeTeardowns::default();
        drop(teardowns.begin("take-a"));
        let earlier = teardowns.outcome("take-a").unwrap();

        let outcome = block_on(await_take_teardown(earlier));

        assert!(outcome
            .unwrap_err()
            .starts_with(NATIVE_TEARDOWN_UNCONFIRMED));
    }

    #[test]
    fn a_repeated_cancel_reports_the_first_discards_failure() {
        let mut teardowns = TakeTeardowns::default();
        let report = teardowns.begin("take-a");
        report.send_replace(Some(Err(format!(
            "{NATIVE_TEARDOWN_UNCONFIRMED}: stop failed"
        ))));

        let outcome = block_on(await_take_teardown(teardowns.outcome("take-a").unwrap()));

        assert_eq!(
            outcome,
            Err(format!("{NATIVE_TEARDOWN_UNCONFIRMED}: stop failed"))
        );
    }

    #[test]
    fn take_teardowns_are_remembered_up_to_a_limit() {
        let mut teardowns = TakeTeardowns::default();
        let reports: Vec<_> = (0..=CANCELLED_START_MEMORY)
            .map(|index| teardowns.begin(&format!("take-{index}")))
            .collect();

        assert!(teardowns.outcome("take-0").is_none());
        assert!(teardowns.outcome("take-1").is_some());
        assert_eq!(teardowns.takes.len(), CANCELLED_START_MEMORY);
        drop(reports);
    }

    #[test]
    fn an_upload_stop_after_the_watchdog_kept_the_take_on_disk_is_final() {
        let outcome =
            watchdog_upload_outcome(Some(WatchdogStop::Saved(Err("disk full".to_string()))));

        assert!(outcome
            .and_then(Result::err)
            .is_some_and(|error| error.starts_with(NATIVE_TAKE_SAVED_LOCALLY)));
        assert!(watchdog_upload_outcome(Some(WatchdogStop::Pending)).is_none());
        assert!(watchdog_upload_outcome(None).is_none());
    }

    #[test]
    fn only_a_cancel_that_ended_its_take_clears_the_picked_screen() {
        assert!(cancel_clears_selection(false, false, false));
        assert!(cancel_clears_selection(true, true, false));
        assert!(cancel_clears_selection(true, false, true));
        assert!(!cancel_clears_selection(true, false, false));
    }
}

fn segment_path_for(
    app: &AppHandle,
    safe_id: &str,
    extension: &str,
    counter: u32,
) -> Result<PathBuf, String> {
    let base_path = pending_recording_path(app, safe_id, extension)?;
    let base_stem = base_path
        .file_stem()
        .and_then(|value| value.to_str())
        .ok_or_else(|| "pending recording path has no valid file stem".to_string())?;
    Ok(base_path.with_file_name(format!(
        "{base_stem}-seg{counter}.{}",
        extension.trim_start_matches('.')
    )))
}

fn pending_recording_file_stem(safe_id: &str, pid: u32) -> String {
    format!("clips-pending-recording-{safe_id}-{pid}")
}

fn start_segment_backend(
    app: &AppHandle,
    custom_pipeline: bool,
    live_upload_enabled: bool,
    safe_id: &str,
    include_audio: bool,
    capture_system_audio: bool,
    include_camera_overlay: bool,
    alignment_generation: u64,
    mic_device_id: Option<&str>,
    mic_device_label: Option<&str>,
    segment_path: &Path,
    target_display_id: Option<u32>,
    target_window_id: Option<u32>,
    target_window_dimensions: Option<(u32, u32)>,
    capture_region: Option<NativeCaptureRegion>,
    max_long_edge: u32,
    frame_rate: u32,
    require_target_display: bool,
) -> Result<(NativeFullscreenBackend, Option<u32>, Option<u32>), String> {
    #[cfg(target_os = "macos")]
    {
        let _ = safe_id;
        let sck_result = refuse_if_capture_stop_pending().and_then(|()| {
            if custom_pipeline {
                start_custom_screencapturekit_backend_at(
                    app,
                    segment_path,
                    include_audio,
                    capture_system_audio,
                    Some(safe_id),
                    include_camera_overlay,
                    alignment_generation,
                    mic_device_id,
                    mic_device_label,
                    target_display_id,
                    target_window_id,
                    target_window_dimensions,
                    capture_region,
                    max_long_edge,
                    false,
                    false,
                    true,
                    live_upload_enabled,
                    None,
                    frame_rate,
                    require_target_display,
                )
            } else {
                start_screencapturekit_backend_at(
                    app,
                    segment_path,
                    include_audio,
                    capture_system_audio,
                    include_camera_overlay,
                    alignment_generation,
                    safe_id,
                    mic_device_id,
                    mic_device_label,
                    target_display_id,
                    target_window_id,
                    target_window_dimensions,
                    capture_region,
                    max_long_edge,
                    false,
                    None,
                    frame_rate,
                    require_target_display,
                )
            }
        });
        match sck_result {
            Ok((backend, w, h)) => return Ok((backend, w, h)),
            Err(sck_err) => {
                if frame_rate != NATIVE_CAPTURE_FPS
                    || require_target_display
                    || sck_err.starts_with(CAPTURE_STOP_PENDING_PREFIX)
                {
                    // A previous ScreenCaptureKit session may still be live at
                    // the OS level. `screencapture` is not guaranteed
                    // independent of ScreenCaptureKit on every macOS version,
                    // so falling back here could race the same
                    // still-tearing-down session this guard exists to avoid.
                    return Err(sck_err);
                }
                if target_window_id.is_some() {
                    return Err(format!(
                        "ScreenCaptureKit could not resume the selected window recording: {sck_err}"
                    ));
                }
                if let Some(permission_err) = should_skip_screencapture_fallback(&sck_err) {
                    eprintln!(
                        "[clips-tray] ScreenCaptureKit resume unavailable due to screen-capture permission; not falling back to screencapture: {sck_err}"
                    );
                    return Err(permission_err);
                }
                if include_audio {
                    let mic_description = if mic_device_id
                        .is_some_and(|value| !value.trim().is_empty())
                        || mic_device_label.is_some_and(|value| !value.trim().is_empty())
                    {
                        "the selected microphone"
                    } else {
                        "the resolved default microphone"
                    };
                    return Err(format!(
                        "ScreenCaptureKit resume failed before it could use {mic_description} ({sck_err}). Clips did not fall back to macOS screencapture because that would ignore the requested input."
                    ));
                }
                eprintln!(
                    "[clips-tray] ScreenCaptureKit resume failed; falling back to screencapture: {sck_err}"
                );
            }
        }
        let (backend, w, h) = start_screencapture_backend_at(
            app,
            segment_path,
            include_audio,
            target_display_id,
            capture_region,
        )
        .map_err(|fallback_err| {
            format!(
                "ScreenCaptureKit resume failed; screencapture fallback failed ({fallback_err})"
            )
        })?;
        Ok((backend, w, h))
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (
            app,
            custom_pipeline,
            live_upload_enabled,
            safe_id,
            include_audio,
            capture_system_audio,
            mic_device_id,
            mic_device_label,
            segment_path,
            target_display_id,
            target_window_id,
            target_window_dimensions,
            capture_region,
            max_long_edge,
            require_target_display,
        );
        Err("Native full-screen recording is currently macOS-only.".into())
    }
}

#[cfg(target_os = "macos")]
const SHAREABLE_CONTENT_PREFETCH_TTL: Duration = Duration::from_secs(15);

#[cfg(target_os = "macos")]
static PREFETCHED_SHAREABLE_CONTENT: Mutex<Option<(Instant, SCShareableContent)>> =
    Mutex::new(None);

#[cfg(target_os = "macos")]
static SHAREABLE_CONTENT_PREFETCH_IN_FLIGHT: AtomicBool = AtomicBool::new(false);

#[cfg(target_os = "macos")]
struct ShareableContentPrefetchGuard;

#[cfg(target_os = "macos")]
impl Drop for ShareableContentPrefetchGuard {
    fn drop(&mut self) {
        SHAREABLE_CONTENT_PREFETCH_IN_FLIGHT.store(false, Ordering::SeqCst);
    }
}

#[cfg(target_os = "macos")]
fn take_prefetched_shareable_content(target_display_id: Option<u32>) -> Option<SCShareableContent> {
    let mut guard = PREFETCHED_SHAREABLE_CONTENT.lock().ok()?;
    let (fetched_at, content) = guard.take()?;
    if fetched_at.elapsed() > SHAREABLE_CONTENT_PREFETCH_TTL {
        return None;
    }
    if let Some(id) = target_display_id {
        if !content.displays().iter().any(|d| d.display_id() == id) {
            return None;
        }
    }
    Some(content)
}

#[tauri::command]
pub async fn native_fullscreen_prefetch_capture_content() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        // This runs at launch, before anyone asks to record. Without Screen
        // Recording permission, the shareable-content lookup can make macOS
        // show its permission prompt, so skip it until permission is granted.
        // Recording looks up content itself when nothing was prefetched.
        if !has_screen_capture_permission() {
            eprintln!(
                "[clips-tray] shareable-content prefetch skipped: Screen Recording not granted"
            );
            return Ok(());
        }
        let recently_fetched = PREFETCHED_SHAREABLE_CONTENT
            .lock()
            .ok()
            .and_then(|guard| {
                guard
                    .as_ref()
                    .map(|(at, _)| at.elapsed() < SHAREABLE_CONTENT_PREFETCH_TTL / 3)
            })
            .unwrap_or(false);
        if recently_fetched {
            return Ok(());
        }
        if SHAREABLE_CONTENT_PREFETCH_IN_FLIGHT
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_err()
        {
            return Ok(());
        }
        let _in_flight = ShareableContentPrefetchGuard;
        match tauri::async_runtime::spawn_blocking(SCShareableContent::get).await {
            Ok(Ok(content)) => {
                if let Ok(mut guard) = PREFETCHED_SHAREABLE_CONTENT.lock() {
                    *guard = Some((Instant::now(), content));
                }
            }
            Ok(Err(err)) => {
                eprintln!("[clips-tray] shareable-content prefetch unavailable: {err:?}");
            }
            Err(join_err) => {
                eprintln!("[clips-tray] shareable-content prefetch task panicked: {join_err}");
            }
        }
    }
    Ok(())
}

#[cfg(target_os = "macos")]
pub(crate) fn start_screencapturekit_backend_at(
    app: &AppHandle,
    output_path: &Path,
    include_audio: bool,
    capture_system_audio: bool,
    include_camera_overlay: bool,
    alignment_generation: u64,
    recording_id: &str,
    mic_device_id: Option<&str>,
    mic_device_label: Option<&str>,
    target_display_id: Option<u32>,
    target_window_id: Option<u32>,
    target_window_dimensions: Option<(u32, u32)>,
    capture_region: Option<NativeCaptureRegion>,
    max_long_edge: u32,
    defer_recording_output: bool,
    prefetched_content: Option<SCShareableContent>,
    frame_rate: u32,
    require_target_display: bool,
) -> Result<(NativeFullscreenBackend, Option<u32>, Option<u32>), String> {
    let content = match prefetched_content {
        Some(content) => content,
        None => SCShareableContent::get()
            .map_err(|e| format!("shareable content lookup failed: {e:?}"))?,
    };
    let window = target_window_id.and_then(|id| {
        content
            .windows()
            .into_iter()
            .find(|candidate| candidate.window_id() == id)
    });
    if target_window_id.is_some() && window.is_none() {
        return Err("The selected window is no longer available.".to_string());
    }
    let displays = content.displays();
    let display = if window.is_none() {
        Some(select_capture_display(
            &displays,
            |display| display.display_id(),
            target_display_id,
            require_target_display,
        )?)
    } else {
        None
    };
    let (source_width, source_height) = if let Some(window) = window.as_ref() {
        target_window_dimensions.unwrap_or_else(|| {
            let frame = window.frame();
            (
                frame.width.max(1.0).round() as u32,
                frame.height.max(1.0).round() as u32,
            )
        })
    } else {
        let display = display.expect("display is present when no window is selected");
        (display.width(), display.height())
    };
    let region_rect = if window.is_some() {
        None
    } else {
        region_source_rect(capture_region, source_width, source_height)?
    };
    let (capture_width, capture_height) = region_rect
        .as_ref()
        .map(|(_, width, height)| (*width, *height))
        .unwrap_or((source_width, source_height));
    let (width, height) = capture_dimensions(
        capture_width,
        capture_height,
        capture_pixels_per_point(display),
        max_long_edge,
    );
    let (filter, window_source_rect) = if let Some(window) = window.as_ref() {
        selected_window_capture_filter(&content, window, include_camera_overlay)?
    } else {
        let display = display.expect("display is present when no window is selected");
        let filter_builder = SCContentFilter::create()
            .with_display(display)
            .with_excluding_windows(&[]);
        if let Some((rect, _, _)) = region_rect {
            (filter_builder.with_content_rect(rect).build(), None)
        } else {
            (filter_builder.build(), None)
        }
    };
    let capture_microphone_in_recording = include_audio;
    let selected_mic = if capture_microphone_in_recording {
        resolve_microphone_capture_device(mic_device_id, mic_device_label)?
    } else {
        None
    };

    let mut config = fixed_output_stream_configuration(width, height)
        .with_fps(native_stream_frame_rate(frame_rate))
        .with_queue_depth(8)
        .with_shows_cursor(true)
        .with_captures_audio(capture_system_audio)
        .with_captures_microphone(capture_microphone_in_recording)
        .with_excludes_current_process_audio(true)
        .with_sample_rate(48000)
        .with_channel_count(2);
    if let Some(rect) = window_source_rect
        .map(|geometry| geometry.source_rect)
        .or_else(|| region_rect.map(|(rect, _, _)| rect))
    {
        config.set_source_rect(rect);
    }
    if let Some(device) = selected_mic.as_ref() {
        config.set_microphone_capture_device_id(&device.id);
        eprintln!(
            "[clips-tray] ScreenCaptureKit microphone pinned to {} ({})",
            device.name, device.id
        );
    }
    config.set_stream_name(Some("Clips full-screen recording"));

    let recording_config = SCRecordingOutputConfiguration::new()
        .with_output_url(output_path)
        .with_video_codec(SCRecordingOutputCodec::H264)
        .with_output_file_type(SCRecordingOutputFileType::MP4);
    let finish = Arc::new(RecordingFinish::new());
    let recording = SCRecordingOutput::new_with_delegate(
        &recording_config,
        FinishDelegate {
            finish: Arc::clone(&finish),
        },
    )
    .ok_or_else(|| {
        "ScreenCaptureKit recording output could not be created. macOS 15+ is required.".to_string()
    })?;
    let mut stream = SCStream::new_with_delegate(
        &filter,
        &config,
        StreamEndDelegate {
            app: app.clone(),
            recording_id: recording_id.to_string(),
            finish: Arc::clone(&finish),
        },
    );
    let (mic_ready, mic_sample_count) = if capture_microphone_in_recording {
        let flag = Arc::new(AtomicBool::new(false));
        let sample_count = Arc::new(AtomicU64::new(0));
        let flag_cb = Arc::clone(&flag);
        let sample_count_cb = Arc::clone(&sample_count);
        let app_cb = app.clone();
        let level_tick = Arc::new(AtomicU32::new(0));
        let level_tick_cb = Arc::clone(&level_tick);
        stream.add_output_handler(
            move |sample, of_type| {
                if matches!(of_type, SCStreamOutputType::Microphone) {
                    sample_count_cb.fetch_add(1, Ordering::Relaxed);
                    flag_cb.store(true, Ordering::Relaxed);
                    let tick = level_tick_cb.fetch_add(1, Ordering::Relaxed);
                    if tick % 3 == 0 {
                        if let Some(samples) = extract_mono_audio(&sample, "recording-mic") {
                            let level = samples
                                .iter()
                                .copied()
                                .map(f32::abs)
                                .fold(0.0_f32, f32::max)
                                .min(1.0);
                            let _ = app_cb.emit(
                                "voice:audio-level",
                                RecorderAudioLevelPayload {
                                    level,
                                    source: "mic",
                                },
                            );
                        }
                    }
                }
            },
            SCStreamOutputType::Microphone,
        );
        (Some(flag), Some(sample_count))
    } else {
        (None, None)
    };
    if !defer_recording_output {
        stream
            .add_recording_output(&recording)
            .map_err(|e| format!("add recording output failed: {e:?}"))?;
    }
    if let Err(err) = stream.start_capture() {
        let _ = stream.remove_recording_output(&recording);
        let _ = std::fs::remove_file(output_path);
        return Err(format!("capture start failed: {err:?}"));
    }
    eprintln!(
        "[clips-tray] ScreenCaptureKit recording started: {width}x{height} @ {frame_rate}fps from {capture_width}x{capture_height} (source {source_width}x{source_height}, window={}), mic_requested={include_audio} mic_recorded={capture_microphone_in_recording} system_audio={capture_system_audio} deferred_output={defer_recording_output}",
        target_window_id.is_some()
    );
    let stream = Arc::new(Mutex::new(stream));
    let camera_tracker_shutdown = if should_track_selected_window_camera_capture(
        include_camera_overlay,
        target_window_id,
        defer_recording_output,
    ) {
        target_window_id.map(|target_window_id| {
            let shutdown = Arc::new(AtomicBool::new(false));
            spawn_selected_window_camera_capture_tracker(
                app.clone(),
                Arc::clone(&stream),
                Arc::new(Mutex::new(config)),
                recording_id.to_string(),
                target_window_id,
                alignment_generation,
                Arc::clone(&shutdown),
                window_source_rect,
            );
            shutdown
        })
    } else {
        None
    };
    Ok((
        NativeFullscreenBackend::ScreenCaptureKit {
            stream,
            recording,
            finish,
            mic_ready,
            mic_sample_count,
            camera_tracker_shutdown,
        },
        Some(width),
        Some(height),
    ))
}

#[cfg(target_os = "macos")]
pub(crate) fn start_screencapture_backend_at(
    app: &AppHandle,
    output_path: &Path,
    include_audio: bool,
    target_display_id: Option<u32>,
    capture_region: Option<NativeCaptureRegion>,
) -> Result<(NativeFullscreenBackend, Option<u32>, Option<u32>), String> {
    if !std::path::Path::new("/usr/sbin/screencapture").exists() {
        return Err("macOS screencapture is unavailable on this machine.".into());
    }
    let display_flag = target_display_id
        .and_then(|id| {
            CGDisplay::active_displays().ok().and_then(|ids| {
                ids.iter()
                    .position(|&aid| aid == id)
                    .map(|p| format!("-D{}", p + 1))
            })
        })
        .unwrap_or_else(|| "-D1".to_string());
    let (region_arg, region_width, region_height) = if let Some(region) = capture_region {
        let (mx, my, mw, mh) = crate::util::tray_monitor_physical_rect(app);
        let (rect, width, height) = region_source_rect(Some(region), mw, mh)?
            .ok_or_else(|| "Recording region is unavailable.".to_string())?;
        (
            Some(format!(
                "{},{},{},{}",
                mx + rect.x.round() as i32,
                my + rect.y.round() as i32,
                rect.width.round() as u32,
                rect.height.round() as u32
            )),
            Some(width),
            Some(height),
        )
    } else {
        (None, None, None)
    };
    let mut command = Command::new("/usr/sbin/screencapture");
    command
        .arg("-v")
        .arg("-x")
        .arg("-C")
        .arg(display_flag)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    if include_audio {
        command.arg("-g");
    }
    if let Some(region_arg) = region_arg {
        command.arg(format!("-R{region_arg}"));
    }
    command.arg(output_path);
    let mut child = command
        .spawn()
        .map_err(|e| format!("screencapture spawn failed: {e}"))?;
    std::thread::sleep(Duration::from_millis(300));
    if let Some(status) = child
        .try_wait()
        .map_err(|e| format!("screencapture startup check failed: {e}"))?
    {
        let _ = std::fs::remove_file(output_path);
        return Err(format!(
            "screencapture exited before recording started ({status}). Check Screen Recording and Microphone permissions for Clips."
        ));
    }
    eprintln!("[clips-tray] screencapture recording started");
    Ok((
        NativeFullscreenBackend::Screencapture {
            child,
            output_path: output_path.to_path_buf(),
        },
        region_width,
        region_height,
    ))
}

fn consolidate_segments_into_path(session: &mut NativeFullscreenSession) -> Result<(), String> {
    if session.segments.is_empty() {
        return Err("No recorded segments to consolidate.".into());
    }
    if session.segments.len() == 1 {
        let only = &session.segments[0];
        if only == &session.path {
            return Ok(());
        }
        move_or_copy_file(only, &session.path)?;
        session.segments[0] = session.path.clone();
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        let segments = session.segments.clone();
        for (i, segment) in segments.iter().enumerate() {
            let size = std::fs::metadata(segment).map(|m| m.len()).unwrap_or(0);
            eprintln!(
                "[clips-tray] consolidate input segment {}/{}: {} ({size} bytes)",
                i + 1,
                segments.len(),
                segment.display()
            );
        }
        let target_stem = session
            .path
            .file_stem()
            .and_then(|v| v.to_str())
            .unwrap_or("recording");
        let combined_path = session
            .path
            .with_file_name(format!("{target_stem}-combined.mp4"));
        let _ = std::fs::remove_file(&combined_path);

        concat_mp4_segments(&segments, &combined_path)?;
        move_or_copy_file(&combined_path, &session.path)?;
        for segment in &segments {
            if segment != &session.path {
                let _ = std::fs::remove_file(segment);
            }
        }
        session.segments = vec![session.path.clone()];
        Ok(())
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("Segment concat is only available on macOS.".into())
    }
}

#[tauri::command]
pub async fn native_fullscreen_pending_uploads(
    app: AppHandle,
) -> Result<Vec<PendingNativeRecording>, String> {
    let dir = pending_uploads_dir(&app)?;
    if !dir.exists() {
        return Ok(Vec::new());
    }

    let entries =
        std::fs::read_dir(&dir).map_err(|e| format!("pending recordings lookup failed: {e}"))?;
    let mut pending = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|value| value.to_str()) != Some("json") {
            continue;
        }
        let Ok(saved) = read_saved_recording_metadata_path(&path) else {
            if std::fs::metadata(&path)
                .map(|metadata| metadata.len() == 0)
                .unwrap_or(false)
            {
                let _ = std::fs::remove_file(&path);
            }
            continue;
        };
        if saved_recording_has_local_artifact(&saved) {
            pending.push(PendingNativeRecording::from(&saved));
        } else {
            let _ = std::fs::remove_file(path);
        }
    }
    pending.sort_by(|a, b| b.saved_at.cmp(&a.saved_at));
    Ok(pending)
}

fn is_recording_media_path(path: &Path) -> bool {
    matches!(
        path.extension().and_then(|value| value.to_str()),
        Some("mp4" | "mov")
    )
}

fn is_recording_segment_path(path: &Path) -> bool {
    let Some(stem) = path.file_stem().and_then(|value| value.to_str()) else {
        return false;
    };
    let Some((_, suffix)) = stem.rsplit_once("-seg") else {
        return false;
    };
    !suffix.is_empty() && suffix.chars().all(|value| value.is_ascii_digit())
}

fn orphan_recording_id(path: &Path) -> Option<String> {
    if is_recording_segment_path(path) {
        return None;
    }
    let stem = path.file_stem().and_then(|value| value.to_str())?;
    let value = if let Some(value) = stem.strip_prefix("clips-pending-recording-") {
        value
    } else if let Some(value) = stem.strip_prefix("rewind-") {
        value
    } else if let Some(value) = stem.strip_prefix("clips-fullscreen-") {
        value
    } else {
        return None;
    };
    let (recording_id, suffix) = value.rsplit_once('-')?;
    if recording_id.is_empty() || suffix.is_empty() || !suffix.chars().all(|v| v.is_ascii_digit()) {
        return None;
    }
    Some(recording_id.to_string())
}

fn orphan_recording_mime_type(path: &Path) -> &'static str {
    match path.extension().and_then(|value| value.to_str()) {
        Some("mov") => QUICKTIME_RECORDING_MIME_TYPE,
        _ => MP4_RECORDING_MIME_TYPE,
    }
}

fn orphan_recording_candidates(app: &AppHandle) -> Result<Vec<PathBuf>, String> {
    let local_dir = app
        .path()
        .app_local_data_dir()
        .map_err(|error| format!("local data directory unavailable: {error}"))?
        .join("pending-recordings");
    let native_dir = pending_uploads_dir(app)?;
    let mut candidates = BTreeSet::new();

    for directory in [local_dir, native_dir] {
        let entries = match std::fs::read_dir(&directory) {
            Ok(entries) => entries,
            Err(error) if error.kind() == ErrorKind::NotFound => continue,
            Err(error) => {
                return Err(format!(
                    "orphaned recording lookup failed for {}: {error}",
                    directory.display()
                ));
            }
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if is_recording_media_path(&path) {
                if !is_recording_segment_path(&path) {
                    candidates.insert(path);
                }
            } else if path
                .file_name()
                .and_then(|value| value.to_str())
                .is_some_and(|value| value.ends_with(".intent.json"))
            {
                if let Some(recording_path) = recording_path_from_intent(&path) {
                    candidates.insert(recording_path);
                }
            }
        }
    }
    Ok(candidates.into_iter().collect())
}

fn orphan_recording_paths(path: &Path) -> Vec<PathBuf> {
    let mut paths = if path.is_file() {
        vec![path.to_path_buf()]
    } else {
        Vec::new()
    };
    let Some(parent) = path.parent() else {
        return paths;
    };
    let Some(stem) = path.file_stem().and_then(|value| value.to_str()) else {
        return paths;
    };
    let Some(extension) = path.extension().and_then(|value| value.to_str()) else {
        return paths;
    };
    let prefix = format!("{stem}-seg");
    let mut segments = Vec::new();
    let Ok(entries) = std::fs::read_dir(parent) else {
        return paths;
    };
    for entry in entries.flatten() {
        let candidate = entry.path();
        if candidate.extension().and_then(|value| value.to_str()) != Some(extension) {
            continue;
        }
        let Some(candidate_stem) = candidate.file_stem().and_then(|value| value.to_str()) else {
            continue;
        };
        let Some(suffix) = candidate_stem.strip_prefix(&prefix) else {
            continue;
        };
        let Ok(index) = suffix.parse::<u32>() else {
            continue;
        };
        if candidate.is_file() {
            segments.push((index, candidate));
        }
    }
    segments.sort_by_key(|(index, _)| *index);
    paths.extend(segments.into_iter().map(|(_, path)| path));
    paths
}

fn orphan_recording_intent(
    path: &Path,
    fallback_server_url: &str,
) -> Result<Option<NativeRecordingIntent>, String> {
    let mut intent = match read_recording_intent(path)? {
        Some(intent) => intent,
        None => {
            let Some(recording_id) = orphan_recording_id(path) else {
                return Ok(None);
            };
            if fallback_server_url.trim().is_empty() {
                return Ok(None);
            }
            let is_rewind = path
                .file_stem()
                .and_then(|value| value.to_str())
                .is_some_and(|value| value.starts_with("rewind-"));
            NativeRecordingIntent {
                recording_id,
                server_url: fallback_server_url.trim_end_matches('/').to_string(),
                mime_type: orphan_recording_mime_type(path).to_string(),
                width: None,
                height: None,
                has_audio: false,
                mic_captured: false,
                system_audio_captured: false,
                has_camera: false,
                capture_frame_rate: NATIVE_CAPTURE_FPS,
                started_at_ms: None,
                start_uncertainty_ms: None,
                custom_pipeline: is_rewind,
                audio_cleanup_applied: false,
                saved_at: now_iso(),
                own_storage: false,
            }
        }
    };
    if intent.server_url.trim().is_empty() {
        intent.server_url = fallback_server_url.trim_end_matches('/').to_string();
    }
    if intent.recording_id.trim().is_empty() || intent.server_url.trim().is_empty() {
        return Ok(None);
    }
    Ok(Some(intent))
}

fn recover_orphaned_recording(
    app: &AppHandle,
    path: &Path,
    fallback_server_url: &str,
) -> Result<bool, String> {
    let Some(intent) = orphan_recording_intent(path, fallback_server_url)? else {
        return Ok(false);
    };
    let metadata_path = saved_recording_metadata_path(app, &intent.recording_id)?;
    if metadata_path.exists() {
        if let Ok(saved) = read_saved_recording_metadata_path(&metadata_path) {
            if saved_recording_has_local_artifact(&saved) {
                remove_recording_intent(path);
                return Ok(false);
            }
        }
        return Err(format!(
            "pending metadata already exists for {}",
            intent.recording_id
        ));
    }

    let paths = orphan_recording_paths(path);
    if paths.is_empty() {
        return Ok(false);
    }
    for recording_path in &paths {
        let bytes = std::fs::metadata(recording_path)
            .map_err(|error| format!("orphaned recording metadata unavailable: {error}"))?
            .len();
        if bytes == 0 {
            return Err(format!(
                "orphaned recording is empty: {}",
                recording_path.display()
            ));
        }
        if !playable_recording_file(recording_path, &intent.mime_type) {
            return Err(format!(
                "orphaned recording is not playable yet: {}",
                recording_path.display()
            ));
        }
    }
    let duration_ms = paths.iter().try_fold(0u128, |total, recording_path| {
        let duration = probe_local_media_duration_ms(recording_path)?;
        total
            .checked_add(duration)
            .ok_or_else(|| "orphaned recording duration overflowed".to_string())
    })?;
    if duration_ms == 0 {
        return Err("orphaned recording has no measurable duration".into());
    }
    let bytes = paths.iter().try_fold(0u64, |total, recording_path| {
        let size = std::fs::metadata(recording_path)
            .map_err(|error| format!("orphaned recording metadata unavailable: {error}"))?
            .len();
        total
            .checked_add(size)
            .ok_or_else(|| "orphaned recording size overflowed".to_string())
    })?;
    let file_path = paths
        .first()
        .cloned()
        .ok_or_else(|| "orphaned recording has no file path".to_string())?;
    let segment_paths = if paths.len() > 1 {
        paths.clone()
    } else {
        Vec::new()
    };
    let saved = SavedNativeRecording {
        recording_id: intent.recording_id,
        server_url: intent.server_url.trim_end_matches('/').to_string(),
        file_path,
        segment_paths,
        mime_type: intent.mime_type,
        duration_ms,
        width: intent.width,
        height: intent.height,
        bytes,
        has_audio: intent.has_audio,
        mic_captured: intent.mic_captured,
        system_audio_captured: intent.system_audio_captured,
        has_camera: intent.has_camera,
        capture_frame_rate: intent.capture_frame_rate,
        started_at_ms: intent.started_at_ms,
        start_uncertainty_ms: intent.start_uncertainty_ms,
        saved_at: intent.saved_at,
        last_attempt_at: None,
        last_error: None,
        retry_count: 0,
        retry_attempt_id: None,
        custom_pipeline: intent.custom_pipeline,
        audio_cleanup_applied: intent.audio_cleanup_applied,
        corrupt: false,
        own_storage: intent.own_storage,
    };
    write_saved_recording_metadata(app, &saved)?;
    Ok(true)
}

fn recover_orphaned_recordings(
    app: &AppHandle,
    fallback_server_url: &str,
) -> Result<NativeOrphanedRecordingRecoveryResult, String> {
    let candidates = orphan_recording_candidates(app)?;
    let mut result = NativeOrphanedRecordingRecoveryResult {
        recovered: 0,
        skipped: 0,
    };
    for candidate in candidates {
        match recover_orphaned_recording(app, &candidate, fallback_server_url) {
            Ok(true) => {
                result.recovered = result.recovered.saturating_add(1);
                eprintln!(
                    "[clips-tray] recovered orphaned recording for retry: {}",
                    candidate.display()
                );
            }
            Ok(false) => {}
            Err(error) => {
                result.skipped = result.skipped.saturating_add(1);
                eprintln!(
                    "[clips-tray] skipped orphaned recording {}: {error}",
                    candidate.display()
                );
            }
        }
    }
    Ok(result)
}

#[tauri::command]
pub async fn native_fullscreen_recover_orphaned_uploads(
    app: AppHandle,
    server_url: String,
) -> Result<NativeOrphanedRecordingRecoveryResult, String> {
    let native_recording_active = app
        .try_state::<NativeFullscreenRecordingState>()
        .is_some_and(|state| {
            state
                .inner
                .lock()
                .map(|recording| recording.is_some())
                .unwrap_or(false)
        });
    if native_recording_active || crate::rewind_clip::is_active(&app) {
        return Ok(NativeOrphanedRecordingRecoveryResult {
            recovered: 0,
            skipped: 0,
        });
    }
    let fallback_server_url = server_url.trim_end_matches('/').to_string();
    let worker_app = app.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        recover_orphaned_recordings(&worker_app, &fallback_server_url)
    })
    .await
    .map_err(|error| format!("orphaned recording recovery task failed: {error}"))??;
    if result.recovered > 0 {
        let _ = app.emit("clips:pending-uploads-changed", ());
    }
    Ok(result)
}

#[cfg(test)]
mod orphan_recovery_tests {
    use super::*;

    #[test]
    fn recognizes_recording_ids_without_treating_segments_as_new_clips() {
        assert_eq!(
            orphan_recording_id(Path::new("rewind-dvDBh5T8t4FU-1723456789012.mp4")),
            Some("dvDBh5T8t4FU".into())
        );
        assert_eq!(
            orphan_recording_id(Path::new("clips-fullscreen-e4esSx9NZCZa-1234.mov")),
            Some("e4esSx9NZCZa".into())
        );
        assert_eq!(
            orphan_recording_id(Path::new("clips-pending-recording-e4esSx9NZCZa-1234.mp4")),
            Some("e4esSx9NZCZa".into())
        );
        assert!(is_recording_segment_path(Path::new(
            "clips-fullscreen-e4esSx9NZCZa-1234-seg2.mp4"
        )));
        assert!(is_recording_segment_path(Path::new(
            "clips-pending-recording-e4esSx9NZCZa-1234-seg2.mp4"
        )));
        assert!(
            orphan_recording_id(Path::new("clips-fullscreen-e4esSx9NZCZa-1234-seg2.mp4")).is_none()
        );
        assert!(orphan_recording_id(Path::new(
            "clips-pending-recording-e4esSx9NZCZa-1234-seg2.mp4"
        ))
        .is_none());
        assert!(orphan_recording_id(Path::new("unrelated.mp4")).is_none());
    }

    #[test]
    fn recovers_new_pending_recording_name_without_intent_sidecar() {
        let intent = orphan_recording_intent(
            Path::new("clips-pending-recording-recording-123-456.mp4"),
            "https://clips.example.test/",
        )
        .unwrap()
        .unwrap();

        assert_eq!(intent.recording_id, "recording-123");
        assert_eq!(intent.server_url, "https://clips.example.test");
        assert!(!intent.custom_pipeline);
    }

    #[test]
    fn intent_sidecars_round_trip_and_map_back_to_media() {
        let root = std::env::temp_dir().join(format!(
            "clips-recovery-intent-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let media = root.join("rewind-recording-123.mp4");
        persist_recording_intent(
            &media,
            "recording-123",
            "https://clips.example.test",
            MP4_RECORDING_MIME_TYPE,
            Some(1280),
            Some(720),
            true,
            true,
            false,
            false,
            NATIVE_CAPTURE_FPS,
            None,
            None,
            true,
            false,
            false,
        )
        .unwrap();
        let intent_path = recording_intent_path(&media);
        assert!(intent_path.exists());
        assert_eq!(
            recording_path_from_intent(&intent_path),
            Some(media.clone())
        );
        let intent = read_recording_intent(&media).unwrap().unwrap();
        assert_eq!(intent.recording_id, "recording-123");
        assert_eq!(intent.server_url, "https://clips.example.test");
        assert!(intent.custom_pipeline);
        remove_recording_intent(&media);
        assert!(!intent_path.exists());
        let _ = std::fs::remove_dir_all(root);
    }
}

#[tauri::command]
pub async fn native_fullscreen_recording_retry_upload(
    app: AppHandle,
    server_url: String,
    recording_id: String,
    auth_token: Option<String>,
    cookie: Option<String>,
) -> Result<NativeFullscreenUploadResult, String> {
    if take_native_upload_retry_cancelled(&recording_id) {
        emit_native_upload_progress(&app, &recording_id, "paused", "Retry cancelled", None, None);
        return Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string());
    }
    let mut saved = read_saved_recording_metadata(&app, &recording_id)?;
    saved.server_url = server_url.trim_end_matches('/').to_string();
    saved.last_attempt_at = Some(now_iso());
    saved.last_error = None;
    let claimed_attempt_id = saved_native_retry_attempt_id(&mut saved.retry_attempt_id);
    write_saved_recording_metadata(&app, &saved)?;

    let result = async {
        let (prepared, retry_combined_path) = prepare_saved_recording_file(&app, &saved)?;
        let auth_token = auth_token.unwrap_or_default();
        let cookie = cookie.unwrap_or_default();
        let can_resume_exact_stream = !prepared.temporary && retry_combined_path.is_none();
        let retry_plan = match get_native_retry_upload_plan(
            &app,
            &saved.server_url,
            &saved.recording_id,
            prepared.bytes,
            can_resume_exact_stream,
            &claimed_attempt_id,
            &auth_token,
            &cookie,
        )
        .await
        {
            Ok(plan) => plan,
            Err(err) => {
                if err != NATIVE_UPLOAD_RETRY_CANCELLED {
                    interrupt_native_retry_upload(
                        &saved.server_url,
                        &saved.recording_id,
                        &err,
                        Some(&claimed_attempt_id),
                        None,
                        &auth_token,
                        &cookie,
                    )
                    .await;
                }
                cleanup_prepared_saved_recording_files(&prepared, retry_combined_path);
                return Err(err);
            }
        };

        let active_attempt_id = match &retry_plan {
            NativeRetryUploadPlan::Resume(resume) => resume.attempt_id.clone(),
            NativeRetryUploadPlan::Restart { attempt_id, .. } => attempt_id.clone(),
            NativeRetryUploadPlan::Reconcile => None,
        };
        let active_upload_generation_id = match &retry_plan {
            NativeRetryUploadPlan::Resume(resume) => resume.upload_generation_id.clone(),
            NativeRetryUploadPlan::Restart {
                upload_generation_id,
                ..
            } => upload_generation_id.clone(),
            NativeRetryUploadPlan::Reconcile => None,
        };

        if let NativeRetryUploadPlan::Reconcile = retry_plan {
            cleanup_prepared_saved_recording_files(&prepared, retry_combined_path);
            return Ok(NativeFullscreenUploadResult {
                recording_id: saved.recording_id.clone(),
                duration_ms: saved.duration_ms,
                width: saved.width,
                height: saved.height,
                bytes: prepared.bytes,
                verification_pending: true,
            });
        }

        let (upload_mode, streaming_resume, upload_generation_id) = match retry_plan {
            NativeRetryUploadPlan::Resume(resume) => {
                emit_native_upload_progress(
                    &app,
                    &recording_id,
                    "uploading",
                    "Resuming upload",
                    None,
                    Some(resume.bytes_received as f32 / prepared.bytes as f32),
                );
                let upload_generation_id = resume.upload_generation_id.clone();
                (
                    NativeUploadMode::Streaming,
                    Some(resume),
                    upload_generation_id,
                )
            }
            NativeRetryUploadPlan::Restart {
                attempt_id,
                upload_generation_id,
            } => {
                emit_native_upload_progress(
                    &app,
                    &recording_id,
                    "uploading",
                    "Restarting upload",
                    None,
                    Some(0.0),
                );
                let reset = match reset_upload_chunks(
                    &saved.server_url,
                    &saved.recording_id,
                    &prepared.mime_type,
                    attempt_id.as_deref(),
                    upload_generation_id.as_deref(),
                    &auth_token,
                    &cookie,
                )
                .await
                {
                    Ok(reset) => reset,
                    Err(err) => {
                        if err != NATIVE_UPLOAD_RETRY_CANCELLED {
                            interrupt_native_retry_upload(
                                &saved.server_url,
                                &saved.recording_id,
                                &err,
                                active_attempt_id.as_deref(),
                                active_upload_generation_id.as_deref(),
                                &auth_token,
                                &cookie,
                            )
                            .await;
                        }
                        return Err(err);
                    }
                };
                let reset = accept_native_retry_reset(
                    reset,
                    native_upload_retry_cancelled(&saved.recording_id),
                )?;
                (reset.mode(), None, reset.upload_generation_id)
            }
            NativeRetryUploadPlan::Reconcile => unreachable!("handled above"),
        };

        let upload_result = upload_prepared_recording_file(
            &app,
            &prepared,
            saved.server_url.clone(),
            saved.recording_id.clone(),
            auth_token.clone(),
            cookie.clone(),
            upload_mode,
            saved.duration_ms,
            saved.width,
            saved.height,
            saved.has_audio,
            saved.has_camera,
            active_attempt_id.clone(),
            upload_generation_id.clone(),
            streaming_resume,
            saved.capture_frame_rate,
            saved.started_at_ms,
            saved.start_uncertainty_ms,
        )
        .await;
        let replay_attempt_id = native_replay_attempt_id(
            &upload_result,
            active_attempt_id.as_deref(),
        );
        let replay_upload_generation_id = replay_attempt_id
            .as_ref()
            .and_then(|_| upload_generation_id.clone());
        let mut interruption_upload_generation_id = upload_generation_id.clone();
        let upload_result = if native_upload_restart_required(&upload_result) {
            eprintln!(
                "[clips-tray] native retry replaying from byte zero after the provider requested a restart"
            );
            match reset_upload_chunks(
                &saved.server_url,
                &saved.recording_id,
                &prepared.mime_type,
                replay_attempt_id.as_deref(),
                replay_upload_generation_id.as_deref(),
                &auth_token,
                &cookie,
            )
            .await
            {
                Ok(reset) => {
                    interruption_upload_generation_id = reset.upload_generation_id.clone();
                    let reset = accept_native_retry_reset(
                        reset,
                        native_upload_retry_cancelled(&saved.recording_id),
                    )?;
                    upload_prepared_recording_file(
                        &app,
                        &prepared,
                        saved.server_url.clone(),
                        saved.recording_id.clone(),
                        auth_token.clone(),
                        cookie.clone(),
                        reset.mode(),
                        saved.duration_ms,
                        saved.width,
                        saved.height,
                        saved.has_audio,
                        saved.has_camera,
                        replay_attempt_id.clone(),
                        reset.upload_generation_id,
                        None,
                        saved.capture_frame_rate,
                        saved.started_at_ms,
                        saved.start_uncertainty_ms,
                    )
                    .await
                }
                Err(err) => Err(err),
            }
        } else {
            upload_result
        };
        if let Err(err) = &upload_result {
            if err != NATIVE_UPLOAD_RETRY_CANCELLED {
                interrupt_native_retry_upload(
                    &saved.server_url,
                    &saved.recording_id,
                    err,
                    replay_attempt_id.as_deref(),
                    interruption_upload_generation_id.as_deref(),
                    &auth_token,
                    &cookie,
                )
                .await;
            }
        }
        cleanup_prepared_saved_recording_files(&prepared, retry_combined_path);
        upload_result
    }
    .await;

    match result {
        Ok(result) => {
            if !result.verification_pending {
                clear_saved_recording_after_success(&app, &saved);
            }
            Ok(result)
        }
        Err(err) => {
            clear_native_upload_retry_cancelled(&recording_id);
            if err == NATIVE_UPLOAD_RETRY_CANCELLED {
                emit_native_upload_progress(
                    &app,
                    &recording_id,
                    "paused",
                    "Retry cancelled",
                    None,
                    None,
                );
                return Err(err);
            }
            if is_moov_corrupt_error(&err) {
                saved.corrupt = true;
            }
            persist_saved_recording_error(&app, &mut saved, &err);
            emit_native_upload_progress(&app, &recording_id, "failed", "Retry paused", None, None);
            let suffix = if saved.corrupt {
                "The file is corrupted and cannot be recovered."
            } else {
                "The local copy is still saved, so you can retry again."
            };
            Err(format!("{err}. {suffix}"))
        }
    }
}

#[tauri::command]
pub fn native_fullscreen_recording_cancel_retry(recording_id: String) -> Result<(), String> {
    cancelled_native_upload_retries()
        .lock()
        .map_err(|_| "native upload retry cancellation state is unavailable".to_string())?
        .insert(recording_id);
    Ok(())
}

#[tauri::command]
pub async fn native_fullscreen_recording_mark_upload_error(
    app: AppHandle,
    recording_id: String,
    error: String,
) -> Result<(), String> {
    let mut saved = read_saved_recording_metadata(&app, &recording_id)?;
    saved.last_attempt_at = Some(now_iso());
    saved.last_error = Some(error);
    write_saved_recording_metadata(&app, &saved)?;
    let _ = app.emit("clips:pending-uploads-changed", ());
    Ok(())
}

#[tauri::command]
pub async fn native_fullscreen_recording_clear_upload(
    app: AppHandle,
    recording_id: String,
) -> Result<(), String> {
    let saved = read_saved_recording_metadata(&app, &recording_id)?;
    clear_saved_recording(&app, &saved)?;
    let _ = app.emit("clips:pending-uploads-changed", ());
    Ok(())
}

#[tauri::command]
pub async fn native_fullscreen_recording_dismiss_upload(
    app: AppHandle,
    recording_id: String,
) -> Result<String, String> {
    let mut saved = read_saved_recording_metadata(&app, &recording_id)?;
    let draft_dir = clip_drafts_dir(&app)?.join(sanitize_recording_id(&recording_id));
    std::fs::create_dir_all(&draft_dir)
        .map_err(|e| format!("clip draft directory unavailable: {e}"))?;

    let mut sources = vec![saved.file_path.clone()];
    for segment_path in &saved.segment_paths {
        if !sources.contains(segment_path) {
            sources.push(segment_path.clone());
        }
    }

    let mut moved_any = false;
    for source in sources {
        if !source.exists() {
            continue;
        }
        if source.parent() == Some(draft_dir.as_path()) {
            moved_any = true;
            continue;
        }
        let destination = available_draft_path(&draft_dir, &source);
        move_or_copy_file(&source, &destination)?;
        moved_any = true;

        if saved.file_path == source {
            saved.file_path = destination.clone();
        }
        for segment_path in &mut saved.segment_paths {
            if *segment_path == source {
                *segment_path = destination.clone();
            }
        }
        write_saved_recording_metadata(&app, &saved)?;
    }

    if !moved_any {
        return Err("No saved clip file was available to move into Clip Drafts.".into());
    }

    let metadata_path = saved_recording_metadata_path(&app, &saved.recording_id)?;
    remove_saved_file(&metadata_path, "pending recording metadata")?;
    Ok(draft_dir.to_string_lossy().to_string())
}

#[tauri::command]
pub fn native_fullscreen_open_drafts_folder(app: AppHandle) -> Result<(), String> {
    let dir = clip_drafts_dir(&app)?;
    crate::clips::open_local_recording_folder(dir.to_string_lossy().to_string())
}

fn sanitize_recording_id(value: &str) -> String {
    let safe: String = value
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if safe.is_empty() {
        "recording".to_string()
    } else {
        safe
    }
}

fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

fn recording_intent_path(path: &Path) -> PathBuf {
    let file_name = path
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("recording");
    path.with_file_name(format!("{file_name}.intent.json"))
}

fn recording_path_from_intent(path: &Path) -> Option<PathBuf> {
    let file_name = path.file_name()?.to_str()?;
    let recording_name = file_name.strip_suffix(".intent.json")?;
    Some(path.with_file_name(recording_name))
}

/// Persist only non-secret recording facts. The auth token and cookie remain
/// in the normal session state, so a crash cannot turn this recovery marker
/// into a credentials file.
pub(crate) fn persist_recording_intent(
    path: &Path,
    recording_id: &str,
    server_url: &str,
    mime_type: &str,
    width: Option<u32>,
    height: Option<u32>,
    has_audio: bool,
    mic_captured: bool,
    system_audio_captured: bool,
    has_camera: bool,
    capture_frame_rate: u32,
    started_at_ms: Option<i64>,
    start_uncertainty_ms: Option<u64>,
    custom_pipeline: bool,
    audio_cleanup_applied: bool,
    own_storage: bool,
) -> Result<(), String> {
    if recording_id.trim().is_empty() || server_url.trim().is_empty() {
        return Err("recording recovery intent requires a recording ID and server URL".into());
    }
    let parent = path
        .parent()
        .ok_or_else(|| format!("recording path has no parent: {}", path.display()))?;
    std::fs::create_dir_all(parent)
        .map_err(|error| format!("recording recovery directory unavailable: {error}"))?;
    let intent = NativeRecordingIntent {
        recording_id: recording_id.to_string(),
        server_url: server_url.trim_end_matches('/').to_string(),
        mime_type: mime_type.to_string(),
        width,
        height,
        has_audio,
        mic_captured,
        system_audio_captured,
        has_camera,
        capture_frame_rate,
        started_at_ms,
        start_uncertainty_ms,
        custom_pipeline,
        audio_cleanup_applied,
        saved_at: now_iso(),
        own_storage,
    };
    let data = serde_json::to_vec_pretty(&intent)
        .map_err(|error| format!("recording recovery intent encode failed: {error}"))?;
    let destination = recording_intent_path(path);
    let temporary = destination.with_file_name(format!(
        ".{}.tmp",
        destination
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or("recording.intent.json")
    ));
    std::fs::write(&temporary, data)
        .map_err(|error| format!("recording recovery intent write failed: {error}"))?;
    if let Err(error) = std::fs::rename(&temporary, &destination) {
        let _ = std::fs::remove_file(&temporary);
        return Err(format!(
            "recording recovery intent finalize failed: {error}"
        ));
    }
    Ok(())
}

pub(crate) fn remove_recording_intent(path: &Path) {
    let intent_path = recording_intent_path(path);
    if let Err(error) = std::fs::remove_file(&intent_path) {
        if error.kind() != ErrorKind::NotFound {
            eprintln!(
                "[clips-tray] recording recovery intent cleanup failed for {}: {error}",
                intent_path.display()
            );
        }
    }
}

fn read_recording_intent(path: &Path) -> Result<Option<NativeRecordingIntent>, String> {
    let intent_path = recording_intent_path(path);
    let data = match std::fs::read(&intent_path) {
        Ok(data) => data,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) => {
            return Err(format!(
                "recording recovery intent read failed for {}: {error}",
                intent_path.display()
            ));
        }
    };
    serde_json::from_slice(&data).map(Some).map_err(|error| {
        format!(
            "recording recovery intent decode failed for {}: {error}",
            intent_path.display()
        )
    })
}

fn describe_recording_path(path: &Path) -> String {
    let exists = path.exists();
    let size = std::fs::metadata(path).map(|m| m.len()).ok();
    format!(
        "path={} exists={exists} size={}",
        path.display(),
        size.map(|b| b.to_string()).unwrap_or_else(|| "n/a".into()),
    )
}

fn saved_recording_has_local_artifact(saved: &SavedNativeRecording) -> bool {
    recording_file_has_bytes(&saved.file_path)
        || saved
            .segment_paths
            .iter()
            .any(|path| recording_file_has_bytes(path))
}

fn recording_file_has_bytes(path: &Path) -> bool {
    std::fs::metadata(path)
        .map(|metadata| metadata.len() > 0)
        .unwrap_or(false)
}

fn remove_empty_recording_artifacts(session: &NativeFullscreenSession) {
    for path in session
        .segments
        .iter()
        .chain(std::iter::once(&session.path))
    {
        if !path.exists() {
            continue;
        }
        if std::fs::metadata(path)
            .map(|metadata| metadata.len() > 0)
            .unwrap_or(true)
        {
            continue;
        }
        if let Err(error) = std::fs::remove_file(path) {
            if error.kind() != ErrorKind::NotFound {
                eprintln!(
                    "[clips-tray] empty native recording cleanup failed for {}: {error}",
                    path.display()
                );
            }
        } else {
            remove_recording_intent(path);
        }
    }
}

fn pending_uploads_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app data directory unavailable: {e}"))?
        .join(PENDING_UPLOADS_DIR);
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("pending recordings directory unavailable: {e}"))?;
    Ok(dir)
}

/// Where an uploaded recording's original waits out its week on the Mac.
fn kept_uploads_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app data directory unavailable: {e}"))?
        .join(KEPT_UPLOADS_DIR);
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("uploaded recordings directory unavailable: {e}"))?;
    Ok(dir)
}

fn clip_drafts_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .video_dir()
        .map_err(|e| format!("videos directory unavailable: {e}"))?
        .join("Clips")
        .join(CLIP_DRAFTS_DIR);
    std::fs::create_dir_all(&dir).map_err(|e| format!("clip drafts directory unavailable: {e}"))?;
    Ok(dir)
}

fn available_draft_path(draft_dir: &Path, source: &Path) -> PathBuf {
    let file_name = source
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("clip");
    let preferred = draft_dir.join(file_name);
    if !preferred.exists() {
        return preferred;
    }

    let stem = source
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("clip");
    let extension = source.extension().and_then(|value| value.to_str());
    for suffix in 2.. {
        let candidate_name = match extension {
            Some(extension) => format!("{stem}-{suffix}.{extension}"),
            None => format!("{stem}-{suffix}"),
        };
        let candidate = draft_dir.join(candidate_name);
        if !candidate.exists() {
            return candidate;
        }
    }
    unreachable!()
}

#[cfg(test)]
mod clip_draft_tests {
    use super::available_draft_path;

    #[test]
    fn keeps_existing_drafts_when_file_names_collide() {
        let root = std::env::temp_dir().join(format!(
            "clips-draft-path-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let drafts = root.join("Drafts");
        std::fs::create_dir_all(&drafts).unwrap();
        std::fs::write(drafts.join("clip.mp4"), b"first").unwrap();
        std::fs::write(drafts.join("clip-2.mp4"), b"second").unwrap();

        let source = root.join("clip.mp4");
        assert_eq!(
            available_draft_path(&drafts, &source),
            drafts.join("clip-3.mp4")
        );

        let _ = std::fs::remove_dir_all(root);
    }
}

fn pending_recording_path(
    app: &AppHandle,
    safe_id: &str,
    extension: &str,
) -> Result<PathBuf, String> {
    Ok(pending_uploads_dir(app)?.join(format!(
        "{}.{}",
        pending_recording_file_stem(safe_id, std::process::id()),
        extension.trim_start_matches('.')
    )))
}

fn sanitize_path_component(value: &str, fallback: &str) -> String {
    let safe: String = value
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    if safe.is_empty() {
        fallback.to_string()
    } else {
        safe
    }
}

fn native_extension_for_mime_type(mime_type: &str) -> &'static str {
    if mime_type.eq_ignore_ascii_case(MP4_RECORDING_MIME_TYPE) {
        "mp4"
    } else {
        "mov"
    }
}

#[cfg(target_os = "macos")]
fn normalize_audio_device_name(value: &str) -> String {
    value
        .to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { ' ' })
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(target_os = "macos")]
fn names_match(a: &str, b: &str) -> bool {
    let a = normalize_audio_device_name(a);
    let b = normalize_audio_device_name(b);
    if a.is_empty() || b.is_empty() {
        return false;
    }
    if a == b || a.contains(&b) || b.contains(&a) {
        return true;
    }
    // Token-subset fallback: every token of the shorter name must appear in the
    // longer one (covers reordering and dropped possessives that substring
    // matching misses, e.g. "User's AirPods" -> "User s airpods").
    let a_tokens: Vec<&str> = a.split(' ').collect();
    let b_tokens: Vec<&str> = b.split(' ').collect();
    let (short, long) = if a_tokens.len() <= b_tokens.len() {
        (&a_tokens, &b_tokens)
    } else {
        (&b_tokens, &a_tokens)
    };
    short.iter().all(|token| long.contains(token))
}

#[cfg(target_os = "macos")]
pub(crate) fn resolve_microphone_capture_device(
    device_id: Option<&str>,
    device_label: Option<&str>,
) -> Result<Option<AudioInputDevice>, String> {
    let device_id = device_id.map(str::trim).filter(|value| !value.is_empty());
    let device_label = device_label
        .map(str::trim)
        .filter(|value| !value.is_empty());

    let devices = AudioInputDevice::list();
    devices.iter().for_each(|device| {
        eprintln!(
            "[clips-tray] audio input device: id={} name={}",
            device.id, device.name
        );
    });

    if device_id.is_none() && device_label.is_none() {
        eprintln!(
            "[clips-tray] mic resolve: no explicit input provided -> using macOS default input"
        );
        return Ok(None);
    }

    let resolved = device_id
        .and_then(|id| devices.iter().find(|device| device.id == id))
        .or_else(|| {
            device_label.and_then(|label| {
                devices
                    .iter()
                    .find(|device| names_match(&device.name, label))
            })
        })
        .cloned();

    eprintln!(
        "[clips-tray] mic resolve: requested id={device_id:?} label={device_label:?} -> {}",
        match &resolved {
            Some(device) => format!("matched {} ({})", device.name, device.id),
            None => "NO MATCH".to_string(),
        }
    );

    resolved.map(Some).ok_or_else(|| {
        let requested = device_label.or(device_id).unwrap_or("selected microphone");
        let available = devices
            .iter()
            .map(|device| device.name.as_str())
            .collect::<Vec<_>>()
            .join(", ");
        format!(
            "Selected microphone '{requested}' is not available to ScreenCaptureKit. Available inputs: {available}"
        )
    })
}

/// The microphone a running ScreenCaptureKit meeting capture should be on
/// now: the one the user chose while it is connected, otherwise the Mac's
/// default input, as when no microphone is chosen. Unlike
/// `resolve_microphone_capture_device` it logs nothing, because the meeting's
/// microphone follower asks every second.
#[cfg(target_os = "macos")]
pub(crate) fn current_microphone_capture_target(
    device_id: Option<&str>,
    device_label: Option<&str>,
) -> Option<AudioInputDevice> {
    let device_id = device_id.map(str::trim).filter(|value| !value.is_empty());
    let device_label = device_label
        .map(str::trim)
        .filter(|value| !value.is_empty());
    let devices = AudioInputDevice::list();
    device_id
        .and_then(|id| devices.iter().find(|device| device.id == id))
        .or_else(|| {
            device_label.and_then(|label| {
                devices
                    .iter()
                    .find(|device| names_match(&device.name, label))
            })
        })
        .or_else(|| devices.iter().find(|device| device.is_default))
        .cloned()
        .or_else(AudioInputDevice::default_device)
}

fn local_role_file_stem(role: &str) -> &'static str {
    match role {
        "composed" => "clip",
        "desktop" => "desktop",
        _ => "desktop",
    }
}

fn move_or_copy_file(from: &Path, to: &Path) -> Result<(), String> {
    if let Err(rename_err) = std::fs::rename(from, to) {
        std::fs::copy(from, to).map_err(|copy_err| {
            format!("local recording copy failed: {copy_err}; rename failed: {rename_err}")
        })?;
        std::fs::remove_file(from)
            .map_err(|remove_err| format!("local recording cleanup failed: {remove_err}"))?;
    }
    Ok(())
}

pub(crate) fn save_finalized_native_artifact_to_local_export(
    app: &AppHandle,
    artifact: &FinalizedNativeArtifact,
    folder_name: &str,
    file_role: &str,
) -> Result<NativeFullscreenSaveResult, String> {
    let safe_folder_name = sanitize_path_component(folder_name, "clip");
    let safe_role = match file_role {
        "composed" | "desktop" => file_role,
        _ => "desktop",
    };
    let folder = app
        .path()
        .video_dir()
        .map_err(|e| format!("videos directory unavailable: {e}"))?
        .join("Clips")
        .join(&safe_folder_name);
    std::fs::create_dir_all(&folder)
        .map_err(|e| format!("local recording folder unavailable: {e}"))?;

    let extension = native_extension_for_mime_type(artifact.mime_type);
    let file_name = format!("{}.{}", local_role_file_stem(safe_role), extension);
    let destination = folder.join(&file_name);
    let _ = std::fs::remove_file(&destination);
    move_or_copy_file(&artifact.path, &destination)?;

    let bytes = std::fs::metadata(&destination)
        .map_err(|e| format!("local recording metadata unavailable: {e}"))?
        .len();
    if bytes == 0 {
        let _ = std::fs::remove_file(&destination);
        return Err("Native recording produced an empty file.".into());
    }

    Ok(NativeFullscreenSaveResult {
        recording_id: safe_folder_name,
        folder_path: folder.to_string_lossy().to_string(),
        file: NativeLocalRecordingFile {
            role: safe_role.to_string(),
            path: destination.to_string_lossy().to_string(),
            file_name,
            mime_type: artifact.mime_type.to_string(),
            bytes,
            duration_ms: artifact.duration_ms,
            width: artifact.width,
            height: artifact.height,
        },
    })
}

fn saved_recording_metadata_path(app: &AppHandle, recording_id: &str) -> Result<PathBuf, String> {
    let safe_id = sanitize_recording_id(recording_id);
    Ok(pending_uploads_dir(app)?.join(format!("{safe_id}.json")))
}

fn saved_recording_from_session(
    session: &NativeFullscreenSession,
    server_url: &str,
    recording_id: &str,
    duration_ms: u128,
    has_audio: bool,
    has_camera: bool,
) -> Result<SavedNativeRecording, String> {
    saved_recording_from_path(
        session,
        &session.path,
        Vec::new(),
        server_url,
        recording_id,
        duration_ms,
        has_audio,
        has_camera,
    )
}

fn saved_recording_from_segments(
    session: &NativeFullscreenSession,
    server_url: &str,
    recording_id: &str,
    duration_ms: u128,
    has_audio: bool,
    has_camera: bool,
) -> Result<SavedNativeRecording, String> {
    let segment_paths: Vec<PathBuf> = session
        .segments
        .iter()
        .filter(|path| path.exists())
        .cloned()
        .collect();
    let fallback_path = segment_paths
        .iter()
        .find(|path| playable_recording_file(path, session.mime_type))
        .or_else(|| {
            segment_paths.iter().find(|path| {
                std::fs::metadata(path)
                    .map(|meta| meta.len() > 0)
                    .unwrap_or(false)
            })
        })
        .cloned()
        .ok_or_else(|| "No local recording segment survived consolidation failure.".to_string())?;

    saved_recording_from_path(
        session,
        &fallback_path,
        segment_paths,
        server_url,
        recording_id,
        duration_ms,
        has_audio,
        has_camera,
    )
}

fn saved_recording_from_path(
    session: &NativeFullscreenSession,
    file_path: &Path,
    segment_paths: Vec<PathBuf>,
    server_url: &str,
    recording_id: &str,
    duration_ms: u128,
    has_audio: bool,
    has_camera: bool,
) -> Result<SavedNativeRecording, String> {
    let bytes = std::fs::metadata(file_path)
        .map_err(|e| {
            let diag = describe_recording_path(file_path);
            eprintln!(
                "[clips-tray] native recording file missing at save: {e}; backend={}, segments={}, {diag}",
                session.mime_type,
                session.segments.len(),
            );
            format!("native recording file missing: {e}")
        })?
        .len();
    if bytes == 0 {
        eprintln!(
            "[clips-tray] native recording empty at save: {}",
            describe_recording_path(file_path)
        );
        return Err("Native recording produced an empty file.".into());
    }

    Ok(SavedNativeRecording {
        recording_id: recording_id.to_string(),
        server_url: server_url.trim_end_matches('/').to_string(),
        file_path: file_path.to_path_buf(),
        segment_paths,
        mime_type: session.mime_type.to_string(),
        duration_ms,
        width: session.width,
        height: session.height,
        bytes,
        has_audio,
        mic_captured: session.restart.mic_captured_in_file,
        system_audio_captured: session.restart.capture_system_audio,
        has_camera,
        capture_frame_rate: session.restart.frame_rate,
        started_at_ms: Some(session.started_at_ms),
        start_uncertainty_ms: Some(session.start_uncertainty_ms),
        saved_at: now_iso(),
        last_attempt_at: None,
        last_error: None,
        retry_count: 0,
        retry_attempt_id: None,
        custom_pipeline: session.custom_pipeline,
        audio_cleanup_applied: session.audio_cleanup_applied,
        corrupt: false,
        own_storage: session.restart.own_storage,
    })
}

fn write_saved_recording_metadata(
    app: &AppHandle,
    saved: &SavedNativeRecording,
) -> Result<(), String> {
    let path = saved_recording_metadata_path(app, &saved.recording_id)?;
    let data = serde_json::to_vec_pretty(saved)
        .map_err(|e| format!("pending recording metadata encode failed: {e}"))?;
    write_bytes_atomically(&path, &data, "pending recording metadata")?;
    remove_recording_intent(&saved.file_path);
    for segment_path in &saved.segment_paths {
        remove_recording_intent(segment_path);
    }
    Ok(())
}

fn write_bytes_atomically(path: &Path, data: &[u8], label: &str) -> Result<(), String> {
    let file_name = path
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("recording");
    let temporary = path.with_file_name(format!(".{file_name}.tmp"));
    std::fs::write(&temporary, data).map_err(|error| format!("{label} write failed: {error}"))?;
    if let Err(error) = std::fs::rename(&temporary, path) {
        let _ = std::fs::remove_file(&temporary);
        return Err(format!("{label} finalize failed: {error}"));
    }
    Ok(())
}

fn read_saved_recording_metadata_path(path: &Path) -> Result<SavedNativeRecording, String> {
    let data =
        std::fs::read(path).map_err(|e| format!("pending recording metadata read failed: {e}"))?;
    serde_json::from_slice(&data)
        .map_err(|e| format!("pending recording metadata decode failed: {e}"))
}

fn read_saved_recording_metadata(
    app: &AppHandle,
    recording_id: &str,
) -> Result<SavedNativeRecording, String> {
    let path = saved_recording_metadata_path(app, recording_id)?;
    read_saved_recording_metadata_path(&path)
}

fn remove_saved_file(path: &Path, label: &str) -> Result<(), String> {
    match std::fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(err) if err.kind() == ErrorKind::NotFound => Ok(()),
        Err(err) => Err(format!("{label} remove failed: {err}")),
    }
}

fn clear_saved_recording(app: &AppHandle, saved: &SavedNativeRecording) -> Result<(), String> {
    remove_saved_file(&saved.file_path, "pending recording file")?;
    for segment_path in &saved.segment_paths {
        if segment_path != &saved.file_path {
            remove_saved_file(segment_path, "pending recording segment")?;
        }
    }
    remove_recording_intent(&saved.file_path);
    for segment_path in &saved.segment_paths {
        remove_recording_intent(segment_path);
    }
    let path = saved_recording_metadata_path(app, &saved.recording_id)?;
    remove_saved_file(&path, "pending recording metadata")
}

/// Moves an uploaded recording's media into the kept-uploads folder instead of
/// deleting it, so a clip that went wrong can still be sent again. Its week
/// starts now; `prune_kept_uploads` removes it after that.
fn keep_uploaded_original(app: &AppHandle, saved: &SavedNativeRecording) -> Result<(), String> {
    let dir = kept_uploads_dir(app)?;
    let media = std::iter::once(&saved.file_path).chain(
        saved
            .segment_paths
            .iter()
            .filter(|path| *path != &saved.file_path),
    );
    for path in media {
        let Some(name) = path.file_name() else {
            continue;
        };
        let kept = dir.join(name);
        match std::fs::rename(path, &kept) {
            Ok(()) => {}
            Err(err) if err.kind() == ErrorKind::NotFound => continue,
            Err(err) => return Err(format!("keeping {} failed: {err}", path.display())),
        }
        // A rename keeps the recording's own timestamp. Restart it so a retried
        // older recording still gets its full week. The file is kept either
        // way; if this fails it may just be pruned sooner.
        if let Err(err) = File::options()
            .write(true)
            .open(&kept)
            .and_then(|file| file.set_modified(std::time::SystemTime::now()))
        {
            eprintln!(
                "[clips-tray] kept {} but could not restart its 7-day timestamp, so it may be removed sooner: {err}",
                kept.display()
            );
        }
    }
    Ok(())
}

/// Removes kept originals more than a week old.
fn prune_kept_uploads(app: &AppHandle) {
    let Ok(entries) = kept_uploads_dir(app).and_then(|dir| {
        std::fs::read_dir(dir).map_err(|e| format!("uploaded recordings lookup failed: {e}"))
    }) else {
        return;
    };
    let now = std::time::SystemTime::now();
    for entry in entries.flatten() {
        let Ok(metadata) = entry.metadata() else {
            continue;
        };
        let Ok(modified) = metadata.modified() else {
            continue;
        };
        let age_secs = now
            .duration_since(modified)
            .map(|age| age.as_secs())
            .unwrap_or(0);
        if metadata.is_file() && kept_original_expired(age_secs) {
            if let Err(err) = std::fs::remove_file(entry.path()) {
                eprintln!(
                    "[clips-tray] could not remove kept recording {}: {err}",
                    entry.path().display()
                );
            }
        }
    }
}

fn clear_saved_recording_after_success(app: &AppHandle, saved: &SavedNativeRecording) {
    prune_kept_uploads(app);
    let kept = match keep_uploaded_original(app, saved) {
        Ok(()) => true,
        Err(err) => {
            eprintln!(
                "[clips-tray] upload succeeded for {}, but keeping the local recording failed; removing it instead: {err}",
                saved.recording_id
            );
            false
        }
    };
    if let Err(err) = clear_saved_recording(app, saved) {
        eprintln!(
            "[clips-tray] upload succeeded for {}, but local pending recording cleanup failed: {err}",
            saved.recording_id
        );
    } else if kept {
        eprintln!(
            "[clips-tray] upload succeeded for {}; kept the local recording in {KEPT_UPLOADS_DIR} for 7 days",
            saved.recording_id
        );
    } else {
        eprintln!(
            "[clips-tray] upload succeeded for {}; removed local recording file",
            saved.recording_id
        );
    }
}

fn persist_saved_recording_error(app: &AppHandle, saved: &mut SavedNativeRecording, error: &str) {
    saved.last_attempt_at = Some(now_iso());
    saved.last_error = Some(error.to_string());
    saved.retry_count = saved.retry_count.saturating_add(1);
    let _ = write_saved_recording_metadata(app, saved);
}

pub(crate) fn persist_shared_clip_recording(
    app: &AppHandle,
    path: &Path,
    server_url: &str,
    recording_id: &str,
    duration_ms: u128,
    width: Option<u32>,
    height: Option<u32>,
    include_mic: bool,
    include_system_audio: bool,
    has_camera: bool,
    audio_cleanup_applied: bool,
    error: Option<&str>,
) -> Result<(), String> {
    let bytes = std::fs::metadata(path)
        .map_err(|source| format!("shared Clip local artifact unavailable: {source}"))?
        .len();
    if bytes == 0 {
        return Err("shared Clip local artifact is empty".into());
    }
    let saved = SavedNativeRecording {
        recording_id: recording_id.to_string(),
        server_url: server_url.trim_end_matches('/').to_string(),
        file_path: path.to_path_buf(),
        segment_paths: Vec::new(),
        mime_type: MP4_RECORDING_MIME_TYPE.to_string(),
        duration_ms,
        width,
        height,
        bytes,
        has_audio: include_mic || include_system_audio,
        mic_captured: include_mic,
        system_audio_captured: include_system_audio,
        has_camera,
        capture_frame_rate: NATIVE_CAPTURE_FPS,
        started_at_ms: None,
        start_uncertainty_ms: None,
        saved_at: now_iso(),
        last_attempt_at: error.map(|_| now_iso()),
        last_error: error.map(ToString::to_string),
        retry_count: u32::from(error.is_some()),
        retry_attempt_id: None,
        custom_pipeline: true,
        audio_cleanup_applied,
        corrupt: false,
        own_storage: false,
    };
    write_saved_recording_metadata(app, &saved)?;
    let _ = app.emit("clips:pending-uploads-changed", ());
    Ok(())
}

pub(crate) fn clear_shared_clip_recording(app: &AppHandle, recording_id: &str, path: &Path) {
    let saved = read_saved_recording_metadata(app, recording_id).ok();
    if let Some(saved) = saved {
        // Rewind clips are cut from the rolling screen buffer, so they are still
        // deleted once uploaded rather than kept for a week.
        if let Err(err) = clear_saved_recording(app, &saved) {
            eprintln!(
                "[clips-tray] upload succeeded for {}, but local pending recording cleanup failed: {err}",
                saved.recording_id
            );
        } else {
            eprintln!(
                "[clips-tray] upload succeeded for {}; removed local recording file",
                saved.recording_id
            );
        }
    } else {
        remove_recording_intent(path);
        if let Err(error) = remove_saved_file(path, "shared Clip temporary artifact") {
            eprintln!("[clips-tray] shared Clip cleanup failed: {error}");
        }
    }
    let _ = app.emit("clips:pending-uploads-changed", ());
}

#[cfg(target_os = "macos")]
pub(crate) fn cg_display_id_at_physical_point(
    cx_phys: f64,
    cy_phys: f64,
    scale: f64,
) -> Option<u32> {
    let point = CGPoint::new(cx_phys / scale, cy_phys / scale);
    let (ids, _) = CGDisplay::displays_with_point(point, 4).ok()?;
    ids.into_iter().next()
}

#[cfg(target_os = "macos")]
fn require_capture_display(
    prefetched: Option<SCShareableContent>,
    display_id: u32,
) -> Result<SCShareableContent, String> {
    let content = match prefetched {
        Some(content) => content,
        None => SCShareableContent::get()
            .map_err(|e| format!("shareable content lookup failed: {e:?}"))?,
    };
    let available: Vec<u32> = content
        .displays()
        .iter()
        .map(|display| display.display_id())
        .collect();
    check_required_display(&available, display_id)?;
    Ok(content)
}

/// The display a full-screen recording started now would capture, so agent
/// capture can pin its takes to the screen it was armed on.
#[tauri::command]
pub fn native_recording_display_id(app: AppHandle) -> Option<u32> {
    #[cfg(target_os = "macos")]
    {
        tray_display_id(&app).or_else(|| Some(CGDisplay::main().id))
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = app;
        None
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn tray_display_id(app: &AppHandle) -> Option<u32> {
    if let Some(id) = crate::state::SelectedRecordingDisplay::get(app) {
        return Some(id);
    }

    let tray_rect = app
        .try_state::<crate::state::TrayAnchor>()
        .and_then(|a| a.0.lock().ok().and_then(|g| *g))?;

    let icon_x = match tray_rect.position {
        tauri::Position::Physical(p) => p.x as f64,
        tauri::Position::Logical(p) => p.x,
    };
    let icon_y = match tray_rect.position {
        tauri::Position::Physical(p) => p.y as f64,
        tauri::Position::Logical(p) => p.y,
    };
    let icon_w = match tray_rect.size {
        tauri::Size::Physical(s) => s.width as f64,
        tauri::Size::Logical(s) => s.width,
    };
    let icon_h = match tray_rect.size {
        tauri::Size::Physical(s) => s.height as f64,
        tauri::Size::Logical(s) => s.height,
    };

    let cx_phys = icon_x + icon_w / 2.0;
    let cy_phys = icon_y + icon_h / 2.0;

    let scale = app
        .get_webview_window("popover")
        .and_then(|w| w.available_monitors().ok())
        .and_then(|monitors| {
            monitors.into_iter().find(|m| {
                let mp = m.position();
                let ms = m.size();
                cx_phys as i32 >= mp.x
                    && (cx_phys as i32) < mp.x + ms.width as i32
                    && cy_phys as i32 >= mp.y
                    && (cy_phys as i32) < mp.y + ms.height as i32
            })
        })
        .map(|m| m.scale_factor())
        .unwrap_or(2.0);

    cg_display_id_at_physical_point(cx_phys, cy_phys, scale)
}

#[cfg(target_os = "macos")]
pub(crate) fn monitor_rect_for_display_id(
    app: &AppHandle,
    display_id: u32,
) -> Option<(i32, i32, u32, u32)> {
    let monitors = app
        .get_webview_window("popover")?
        .available_monitors()
        .ok()?;
    for monitor in monitors {
        let pos = monitor.position();
        let size = monitor.size();
        let scale = monitor.scale_factor().max(1.0);
        let cx_phys = pos.x as f64 + size.width as f64 / 2.0;
        let cy_phys = pos.y as f64 + size.height as f64 / 2.0;
        if cg_display_id_at_physical_point(cx_phys, cy_phys, scale) == Some(display_id) {
            return Some((pos.x, pos.y, size.width, size.height));
        }
    }
    None
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn monitor_rect_for_display_id(
    _app: &AppHandle,
    _display_id: u32,
) -> Option<(i32, i32, u32, u32)> {
    None
}

#[cfg(target_os = "macos")]
fn start_screencapturekit_recording(
    app: &AppHandle,
    safe_id: &str,
    include_audio: bool,
    capture_system_audio: bool,
    include_camera_overlay: bool,
    alignment_generation: u64,
    mic_device_id: Option<&str>,
    mic_device_label: Option<&str>,
    target_window_id: Option<u32>,
    target_window_dimensions: Option<(u32, u32)>,
    capture_region: Option<NativeCaptureRegion>,
    own_storage: bool,
    defer_recording_output: bool,
    frame_rate: u32,
    required_display_id: Option<u32>,
    target_display_id: Option<u32>,
) -> Result<NativeFullscreenSession, String> {
    refuse_if_capture_stop_pending()?;
    let path = pending_recording_path(app, safe_id, "mp4")?;
    let _ = std::fs::remove_file(&path);
    let recording_flags = crate::remote_flags::current();
    let use_custom_sck_pipeline = recording_flags.use_custom_sck_pipeline;
    eprintln!(
        "[clips-tray] starting ScreenCaptureKit recording. use_custom_sck_pipeline = {}, path -> {}",
        use_custom_sck_pipeline,
        path.display()
    );
    let check_path = path.parent().unwrap_or(&path);
    if let Some(free) = free_disk_bytes(check_path) {
        if free < DISK_SPACE_BLOCK_BYTES {
            return Err(format!(
                "Not enough disk space to record. Free up at least {} and try again (currently {} free).",
                format_mb(DISK_SPACE_BLOCK_BYTES),
                format_mb(free)
            ));
        } else if free < DISK_SPACE_WARN_BYTES {
            eprintln!(
                "[clips-tray] low disk space at recording start: {} free — recording may fail if space runs out",
                format_mb(free)
            );
        }
    }
    let prefetched_content = take_prefetched_shareable_content(target_display_id);
    let prefetched_content = if include_camera_overlay && target_window_id.is_some() {
        None
    } else {
        prefetched_content
    };
    // A required display is checked against the very content the backend uses,
    // and the backend refuses to fall back from it too.
    let prefetched_content = match required_display_id {
        Some(display_id) => Some(require_capture_display(prefetched_content, display_id)?),
        None => prefetched_content,
    };
    let max_long_edge = max_long_edge(own_storage);
    let (backend, width, height) = if use_custom_sck_pipeline {
        start_custom_screencapturekit_backend_at(
            app,
            &path,
            include_audio,
            capture_system_audio,
            Some(safe_id),
            include_camera_overlay,
            alignment_generation,
            mic_device_id,
            mic_device_label,
            target_display_id,
            target_window_id,
            target_window_dimensions,
            capture_region,
            max_long_edge,
            defer_recording_output,
            false,
            true,
            recording_flags.custom_sck_pipeline_live_upload_enabled,
            prefetched_content,
            frame_rate,
            required_display_id.is_some(),
        )?
    } else {
        start_screencapturekit_backend_at(
            app,
            &path,
            include_audio,
            capture_system_audio,
            include_camera_overlay,
            alignment_generation,
            safe_id,
            mic_device_id,
            mic_device_label,
            target_display_id,
            target_window_id,
            target_window_dimensions,
            capture_region,
            max_long_edge,
            defer_recording_output,
            prefetched_content,
            frame_rate,
            required_display_id.is_some(),
        )?
    };
    let (fallback_width, fallback_height) = primary_monitor_size(app);
    let mut session = new_fullscreen_session(
        backend,
        path,
        MP4_RECORDING_MIME_TYPE,
        width.or(fallback_width),
        height.or(fallback_height),
        RestartInfo {
            safe_id: safe_id.to_string(),
            live_upload_enabled: recording_flags.custom_sck_pipeline_live_upload_enabled,
            include_audio,
            capture_system_audio,
            include_camera_overlay,
            alignment_generation: 0,
            mic_captured_in_file: include_audio,
            mic_device_id: mic_device_id.map(str::to_string),
            mic_device_label: mic_device_label.map(str::to_string),
            segment_counter: 0,
            target_display_id,
            require_target_display: required_display_id.is_some(),
            target_window_id,
            target_window_dimensions,
            capture_region,
            own_storage,
            frame_rate,
        },
    );
    session.audio_cleanup_applied = use_custom_sck_pipeline
        && include_audio
        && crate::config::feature_config(app).voice_cleanup_enabled;
    session.pending_recording_output = defer_recording_output;
    session.disk_monitor_stop = Some(spawn_disk_monitor(app.clone(), session.path.clone()));
    Ok(session)
}

#[cfg(target_os = "macos")]
fn start_screencapture_recording(
    app: &AppHandle,
    safe_id: &str,
    include_audio: bool,
    capture_system_audio: bool,
    capture_region: Option<NativeCaptureRegion>,
    own_storage: bool,
) -> Result<NativeFullscreenSession, String> {
    let target_display_id = tray_display_id(app);
    let path = pending_recording_path(app, safe_id, "mov")?;
    let _ = std::fs::remove_file(&path);
    eprintln!(
        "[clips-tray] starting screencapture (fallback) recording -> {}",
        path.display()
    );
    if let Some(free) = free_disk_bytes(path.parent().unwrap_or(&path)) {
        if free < DISK_SPACE_BLOCK_BYTES {
            return Err(format!(
                "Not enough disk space to record. Free up at least {} and try again (currently {} free).",
                format_mb(DISK_SPACE_BLOCK_BYTES),
                format_mb(free)
            ));
        } else if free < DISK_SPACE_WARN_BYTES {
            eprintln!(
                "[clips-tray] low disk space at recording start: {} free — recording may fail if space runs out",
                format_mb(free)
            );
        }
    }
    let (backend, w, h) = start_screencapture_backend_at(
        app,
        &path,
        include_audio,
        target_display_id,
        capture_region,
    )?;
    let (fallback_width, fallback_height) = primary_monitor_size(app);
    let mut session = new_fullscreen_session(
        backend,
        path,
        QUICKTIME_RECORDING_MIME_TYPE,
        w.or(fallback_width),
        h.or(fallback_height),
        RestartInfo {
            safe_id: safe_id.to_string(),
            live_upload_enabled: false,
            include_audio,
            capture_system_audio,
            include_camera_overlay: false,
            alignment_generation: 0,
            mic_captured_in_file: include_audio,
            mic_device_id: None,
            mic_device_label: None,
            segment_counter: 0,
            target_display_id,
            require_target_display: false,
            target_window_id: None,
            target_window_dimensions: None,
            capture_region,
            own_storage,
            frame_rate: NATIVE_CAPTURE_FPS,
        },
    );
    session.audio_cleanup_applied = false;
    session.disk_monitor_stop = Some(spawn_disk_monitor(app.clone(), session.path.clone()));
    Ok(session)
}

fn new_fullscreen_session(
    backend: NativeFullscreenBackend,
    path: PathBuf,
    mime_type: &'static str,
    width: Option<u32>,
    height: Option<u32>,
    restart: RestartInfo,
) -> NativeFullscreenSession {
    #[cfg(target_os = "macos")]
    let custom_pipeline = matches!(
        backend,
        NativeFullscreenBackend::CustomScreenCaptureKit { .. }
    );
    #[cfg(not(target_os = "macos"))]
    let custom_pipeline = false;
    let now = Instant::now();
    let started_at_ms = Utc::now().timestamp_millis();
    NativeFullscreenSession {
        backend: Some(backend),
        path: path.clone(),
        mime_type,
        started_at: now,
        started_at_ms,
        start_uncertainty_ms: 1,
        width,
        height,
        segments: vec![path],
        pause_intervals: Vec::new(),
        current_segment_started_at: now,
        lost_segment_duration: Duration::ZERO,
        lost_segment_count: 0,
        paused_at: None,
        pause_failure: None,
        finalizing: None,
        restart,
        pending_recording_output: false,
        custom_pipeline,
        audio_cleanup_applied: false,
        #[cfg(target_os = "macos")]
        live_upload: None,
        had_live_upload: false,
        #[cfg(target_os = "macos")]
        rich_recording: None,
        disk_monitor_stop: None,
    }
}

pub(crate) fn primary_monitor_size(app: &AppHandle) -> (Option<u32>, Option<u32>) {
    let monitor_size = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|monitor| *monitor.size());
    (
        monitor_size.map(|size| size.width),
        monitor_size.map(|size| size.height),
    )
}

/// How many pixels a display draws per point: 2 on a Retina display. Both
/// sides come from the display's mode, so a rotated display reads the same.
/// Falls back to 1, the size in points, when the mode can't be read.
#[cfg(target_os = "macos")]
fn display_pixels_per_point(display_id: u32) -> f64 {
    let Some(mode) = CGDisplay::new(display_id).display_mode() else {
        eprintln!(
            "[clips-tray] display {display_id} has no readable mode; capturing at point size"
        );
        return 1.0;
    };
    let (width_px, width_pt) = (mode.pixel_width() as f64, mode.width() as f64);
    if width_px > 0.0 && width_pt > 0.0 {
        (width_px / width_pt).max(1.0)
    } else {
        eprintln!(
            "[clips-tray] display {display_id} reports an empty mode; capturing at point size"
        );
        1.0
    }
}

/// Pixels per point for what is being captured. A display's size is in
/// points; a window's already arrives in pixels from the picker
/// (`SCPickerResult::pixel_size`), so it is not scaled again.
#[cfg(target_os = "macos")]
fn capture_pixels_per_point(display: Option<&SCDisplay>) -> f64 {
    display.map_or(1.0, |display| display_pixels_per_point(display.display_id()))
}

/// The capture's output size: the source, given in points, at the pixels the
/// display draws it with, scaled down until its long edge fits `max_long_edge`
/// and never scaled up past those pixels, with even sides for H.264.
#[cfg(any(target_os = "macos", test))]
fn capture_dimensions(
    width_pt: u32,
    height_pt: u32,
    pixels_per_point: f64,
    max_long_edge: u32,
) -> (u32, u32) {
    let pixels_per_point = if pixels_per_point.is_finite() {
        pixels_per_point.max(1.0)
    } else {
        1.0
    };
    let width = (f64::from(width_pt.max(1)) * pixels_per_point).round() as u32;
    let height = (f64::from(height_pt.max(1)) * pixels_per_point).round() as u32;
    upload_sizing::fit_long_edge(width, height, max_long_edge)
}

#[cfg(test)]
mod capture_dimensions_tests {
    use super::capture_dimensions;

    #[test]
    fn a_retina_display_is_captured_at_its_pixels_up_to_the_cap() {
        assert_eq!(capture_dimensions(2560, 1440, 2.0, 1920), (1920, 1080));
        assert_eq!(capture_dimensions(2560, 1440, 2.0, 1280), (1280, 720));
        assert_eq!(capture_dimensions(1147, 745, 2.0, 1920), (1920, 1246));
        assert_eq!(capture_dimensions(1147, 745, 2.0, 1280), (1280, 830));
    }

    #[test]
    fn a_small_window_keeps_its_own_pixels() {
        assert_eq!(capture_dimensions(600, 400, 2.0, 1920), (1200, 800));
        assert_eq!(capture_dimensions(600, 400, 1.0, 1920), (600, 400));
        assert_eq!(capture_dimensions(1080, 1920, 1.0, 1920), (1080, 1920));
    }

    #[test]
    fn an_unreadable_scale_falls_back_to_points() {
        assert_eq!(capture_dimensions(1470, 956, 0.0, 1920), (1470, 956));
        assert_eq!(capture_dimensions(1470, 956, f64::NAN, 1280), (1280, 832));
    }
}

#[cfg(test)]
mod take_storage_tests {
    use super::detached_discard_tests::hardware_free_session;
    use super::*;

    #[test]
    fn each_take_is_sized_for_its_own_storage_on_upload_retry_and_recovery() {
        let root = std::env::temp_dir().join(format!(
            "clips-take-storage-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&root).unwrap();
        for (own_storage, long_edge) in [(true, 1920), (false, 1280)] {
            let path = root.join(format!("take-{own_storage}.mp4"));
            std::fs::write(&path, b"take").unwrap();
            let mut session = hardware_free_session(path.clone(), Vec::new());
            session.restart.own_storage = own_storage;

            let artifact = FinalizedNativeArtifact::from_session(&session, 1_000);
            assert_eq!(max_long_edge(artifact.own_storage), long_edge);

            let saved = saved_recording_from_path(
                &session,
                &path,
                Vec::new(),
                "https://clips.example.test",
                "recording-1",
                1_000,
                false,
                false,
            )
            .unwrap();
            let saved: SavedNativeRecording =
                serde_json::from_slice(&serde_json::to_vec(&saved).unwrap()).unwrap();
            assert_eq!(max_long_edge(saved.own_storage), long_edge);

            persist_recording_intent(
                &path,
                "recording-1",
                "https://clips.example.test",
                MP4_RECORDING_MIME_TYPE,
                Some(long_edge),
                Some(1080),
                false,
                false,
                false,
                false,
                NATIVE_CAPTURE_FPS,
                None,
                None,
                true,
                false,
                own_storage,
            )
            .unwrap();
            let intent = read_recording_intent(&path).unwrap().unwrap();
            assert_eq!(max_long_edge(intent.own_storage), long_edge);
            remove_recording_intent(&path);
        }
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn a_take_saved_before_storage_was_recorded_keeps_the_hosted_size() {
        let saved: SavedNativeRecording = serde_json::from_value(serde_json::json!({
            "recordingId": "recording-1",
            "serverUrl": "https://clips.example.test",
            "filePath": "/tmp/take.mp4",
            "mimeType": MP4_RECORDING_MIME_TYPE,
            "durationMs": 1000,
            "width": 1280,
            "height": 832,
            "bytes": 4,
            "hasAudio": false,
            "hasCamera": false,
            "savedAt": "2026-12-08T00:00:00Z",
            "retryCount": 0
        }))
        .unwrap();
        assert_eq!(max_long_edge(saved.own_storage), 1280);
        let rewind = FinalizedNativeArtifact::rewind_mp4(
            PathBuf::from("/tmp/rewind.mp4"),
            1_000,
            Some(1280),
            Some(832),
            false,
            false,
        );
        assert_eq!(max_long_edge(rewind.own_storage), 1280);
    }
}

/// ScreenCaptureKit skips a screen update that comes even slightly sooner than
/// the stream's frame interval. A stream capped at 60 lost 4-11% of a 60 fps
/// page's frames on 60 Hz and 120 Hz displays. This leaves room for the early
/// ones and still records close to 60 fps.
#[cfg(target_os = "macos")]
const NATIVE_MOTION_STREAM_FPS: u32 = 75;

#[cfg(target_os = "macos")]
fn native_stream_frame_rate(capture_frame_rate: u32) -> u32 {
    if capture_frame_rate == NATIVE_MOTION_CAPTURE_FPS {
        NATIVE_MOTION_STREAM_FPS
    } else {
        capture_frame_rate
    }
}

#[cfg(target_os = "macos")]
fn fixed_output_stream_configuration(width: u32, height: u32) -> SCStreamConfiguration {
    // The writer keeps its initial track dimensions for the full recording.
    SCStreamConfiguration::new()
        .with_width(width)
        .with_height(height)
        .with_preserves_aspect_ratio(true)
}

#[cfg(all(test, target_os = "macos"))]
mod fixed_output_stream_configuration_tests {
    use super::{
        fixed_output_stream_configuration, native_stream_frame_rate, NATIVE_CAPTURE_FPS,
        NATIVE_MOTION_CAPTURE_FPS,
    };

    #[test]
    fn fixed_writer_dimensions_preserve_capture_aspect_ratio() {
        let config = fixed_output_stream_configuration(1280, 720);

        assert!(config.preserves_aspect_ratio());
    }

    #[test]
    fn only_a_motion_stream_may_run_faster_than_its_target() {
        assert!(native_stream_frame_rate(NATIVE_MOTION_CAPTURE_FPS) > NATIVE_MOTION_CAPTURE_FPS);
        assert_eq!(
            native_stream_frame_rate(NATIVE_CAPTURE_FPS),
            NATIVE_CAPTURE_FPS
        );
    }
}

#[cfg(target_os = "macos")]
fn region_source_rect(
    region: Option<NativeCaptureRegion>,
    source_width: u32,
    source_height: u32,
) -> Result<Option<(CGRect, u32, u32)>, String> {
    let Some(region) = region else {
        return Ok(None);
    };
    let clamp_unit = |value: f64| {
        if value.is_finite() {
            value.clamp(0.0, 1.0)
        } else {
            0.0
        }
    };
    let source_width = source_width.max(2);
    let source_height = source_height.max(2);
    let x = clamp_unit(region.x) * source_width as f64;
    let y = clamp_unit(region.y) * source_height as f64;
    let max_width = (source_width as f64 - x).max(1.0);
    let max_height = (source_height as f64 - y).max(1.0);
    let width = (clamp_unit(region.width) * source_width as f64)
        .clamp(1.0, max_width)
        .floor();
    let height = (clamp_unit(region.height) * source_height as f64)
        .clamp(1.0, max_height)
        .floor();

    let width_u32 = width as u32;
    let height_u32 = height as u32;
    if width_u32 < 2 || height_u32 < 2 {
        return Err("Recording region is too small.".into());
    }

    Ok(Some((
        CGRect::new(x.floor(), y.floor(), width, height),
        width_u32,
        height_u32,
    )))
}

#[cfg(any(target_os = "macos", test))]
const SCK_FINALIZE_TIMEOUT: Duration = Duration::from_secs(10);

// Finalize time grows with segment length and load; a segment saved without
// its moov is dropped, so keep waiting rather than lose the media.
#[cfg(any(target_os = "macos", test))]
const SCK_FINALIZE_SLOW_GRACE: Duration = Duration::from_secs(110);

#[cfg(any(target_os = "macos", test))]
fn wait_for_slow_finalize<T>(mut wait: impl FnMut(Duration) -> Option<T>) -> Option<T> {
    let finalize_started = Instant::now();
    let outcome = wait(SCK_FINALIZE_TIMEOUT);
    if outcome.is_some() {
        return outcome;
    }
    eprintln!(
        "[clips-tray] SCRecordingOutput finalize is slow (>{}s); waiting up to {}s more",
        SCK_FINALIZE_TIMEOUT.as_secs(),
        SCK_FINALIZE_SLOW_GRACE.as_secs()
    );
    let outcome = wait(SCK_FINALIZE_SLOW_GRACE);
    match &outcome {
        Some(_) => eprintln!(
            "[clips-tray] SCRecordingOutput finalize completed after {}ms",
            finalize_started.elapsed().as_millis()
        ),
        None => eprintln!(
            "[clips-tray] SCRecordingOutput finalize callback did not fire within {}s after stop_capture; saving file as-is — if its moov is missing this segment is dropped and that part of the clip is lost",
            (SCK_FINALIZE_TIMEOUT + SCK_FINALIZE_SLOW_GRACE).as_secs()
        ),
    }
    outcome
}

#[cfg(target_os = "macos")]
const SCK_STOP_TIMEOUT: Duration = Duration::from_secs(3);

#[cfg(target_os = "macos")]
pub(crate) use crate::capture_stop::{pending_capture_stop_workers, run_bounded_capture_stop};

fn capture_teardown_pending() -> bool {
    #[cfg(target_os = "macos")]
    {
        pending_capture_stop_workers() > 0
    }
    #[cfg(not(target_os = "macos"))]
    {
        false
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn refuse_if_capture_stop_pending() -> Result<(), String> {
    if pending_capture_stop_workers() > 0 {
        return Err(format!(
            "{CAPTURE_STOP_PENDING_PREFIX}A previous recording is still shutting down. Wait a moment and try again."
        ));
    }
    Ok(())
}

#[cfg(all(test, target_os = "macos"))]
mod bounded_capture_stop_tests {
    use super::run_bounded_capture_stop;
    use std::sync::{Mutex, MutexGuard, OnceLock};
    use std::time::{Duration, Instant};

    fn test_guard() -> MutexGuard<'static, ()> {
        static TEST_LOCK: OnceLock<Mutex<()>> = OnceLock::new();
        TEST_LOCK
            .get_or_init(|| Mutex::new(()))
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    #[test]
    fn returns_the_capture_stop_result() {
        let _guard = test_guard();
        assert_eq!(
            run_bounded_capture_stop(|| Ok(()), Duration::from_millis(50)),
            Ok(())
        );
        assert_eq!(
            run_bounded_capture_stop(|| Err("stop failed".to_string()), Duration::from_millis(50)),
            Err("stop failed".to_string())
        );
    }

    #[test]
    fn releases_the_caller_when_capture_stop_hangs() {
        let _guard = test_guard();
        let started = Instant::now();
        let result = run_bounded_capture_stop(
            || {
                std::thread::sleep(Duration::from_secs(1));
                Ok(())
            },
            Duration::from_millis(20),
        );
        assert!(result.unwrap_err().contains("timed out"));
        assert!(started.elapsed() < Duration::from_millis(250));
        while super::pending_capture_stop_workers() > 0 {
            std::thread::sleep(Duration::from_millis(10));
        }
    }

    #[test]
    fn tracks_a_timed_out_worker_until_it_actually_finishes() {
        let _guard = test_guard();
        use super::pending_capture_stop_workers;
        let baseline = pending_capture_stop_workers();
        let result = run_bounded_capture_stop(
            || {
                std::thread::sleep(Duration::from_millis(200));
                Ok(())
            },
            Duration::from_millis(20),
        );
        assert!(result.unwrap_err().contains("timed out"));
        assert!(
            pending_capture_stop_workers() > baseline,
            "a timed-out stop must stay counted as outstanding — the caller \
             gave up waiting, but the worker (and the lock it holds) is still alive"
        );
        let deadline = Instant::now() + Duration::from_millis(1000);
        while pending_capture_stop_workers() > baseline && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(10));
        }
        assert_eq!(
            pending_capture_stop_workers(),
            baseline,
            "the counter must drop back once the worker's stop() call actually returns"
        );
    }
}

#[cfg(all(test, target_os = "macos"))]
mod screencapture_fallback_tests {
    use super::{looks_like_screen_capture_permission_error, verify_screencapture_output};
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_recording_path(name: &str) -> PathBuf {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|duration| duration.as_nanos())
            .unwrap_or(0);
        std::env::temp_dir().join(format!(
            "clips-native-screen-test-{name}-{}-{stamp}.mov",
            std::process::id()
        ))
    }

    #[test]
    fn detects_screen_capture_tcc_denial() {
        assert!(looks_like_screen_capture_permission_error(
            "Content unavailable: The user declined TCCs for application, window, display capture"
        ));
        assert!(looks_like_screen_capture_permission_error(
            "Screen Recording permission denied"
        ));
        assert!(!looks_like_screen_capture_permission_error(
            "ScreenCaptureKit stop failed: connection interrupted"
        ));
    }

    #[test]
    fn fallback_output_validation_rejects_missing_file() {
        let path = temp_recording_path("missing");
        let _ = std::fs::remove_file(&path);

        let err = verify_screencapture_output(&path, None).unwrap_err();

        assert!(err.contains("stopped without writing a recording file"));
        assert!(err.contains("Screen Recording permission denied"));
    }

    #[test]
    fn fallback_output_validation_rejects_empty_file() {
        let path = temp_recording_path("empty");
        std::fs::write(&path, b"").expect("create empty fallback file");

        let err = verify_screencapture_output(&path, None).unwrap_err();

        assert!(err.contains("produced an empty recording file"));
        assert!(err.contains("Screen Recording permission denied"));
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn fallback_output_validation_accepts_non_empty_file() {
        let path = temp_recording_path("non-empty");
        std::fs::write(&path, b"not-empty").expect("create fallback file");

        assert!(verify_screencapture_output(&path, None).is_ok());
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn fallback_output_validation_rejects_failed_exit_even_with_bytes() {
        let path = temp_recording_path("failed-exit");
        std::fs::write(&path, b"partial").expect("create partial fallback file");
        let status = std::process::Command::new("/usr/bin/false")
            .status()
            .expect("run failing command");

        let err = verify_screencapture_output(&path, Some(status)).unwrap_err();

        assert!(err.contains("exited unsuccessfully"));
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn fallback_output_validation_accepts_sigint_stop() {
        let path = temp_recording_path("sigint-stop");
        std::fs::write(&path, b"finalized").expect("create fallback file");
        let status = std::process::Command::new("/bin/sh")
            .args(["-c", "kill -INT $$"])
            .status()
            .expect("run signal command");

        assert!(verify_screencapture_output(&path, Some(status)).is_ok());
        let _ = std::fs::remove_file(&path);
    }
}

pub(crate) fn stop_native_recording(
    backend: &mut NativeFullscreenBackend,
    wait_for_finalize: bool,
) -> Result<(), String> {
    match backend {
        NativeFullscreenBackend::Screencapture { child, output_path } => {
            stop_screencapture(child, output_path, wait_for_finalize)
        }
        #[cfg(target_os = "macos")]
        NativeFullscreenBackend::CustomScreenCaptureKit {
            stream,
            writer,
            watchdog_shutdown,
            ..
        } => {
            eprintln!(
                "[clips-tray] stopping custom capture (wait_for_finalize={wait_for_finalize})"
            );
            watchdog_shutdown.store(true, Ordering::SeqCst);
            let stream_for_stop = Arc::clone(stream);
            let stop_result = run_bounded_capture_stop(
                move || {
                    stream_for_stop
                        .lock()
                        .map_err(|e| format!("custom ScreenCaptureKit stop lock poisoned: {e}"))
                        .and_then(|guard| {
                            guard
                                .stop_capture()
                                .map_err(|e| format!("custom ScreenCaptureKit stop failed: {e:?}"))
                        })
                },
                SCK_STOP_TIMEOUT,
            );
            if let Err(err) = &stop_result {
                eprintln!("[clips-tray] custom capture stop_capture error: {err}");
            }
            let finish_result = writer.finish(wait_for_finalize);
            match finish_result {
                Ok(()) => stop_result,
                Err(err) => Err(format!("{CAPTURE_FINALIZE_INCOMPLETE_PREFIX}{err}")),
            }
        }
        #[cfg(target_os = "macos")]
        NativeFullscreenBackend::ScreenCaptureKit {
            stream,
            finish,
            camera_tracker_shutdown,
            ..
        } => {
            if let Some(shutdown) = camera_tracker_shutdown {
                shutdown.store(true, Ordering::SeqCst);
            }
            finish.note_stop_requested();
            let stream_for_stop = Arc::clone(stream);
            let stop_result = run_bounded_capture_stop(
                move || {
                    stream_for_stop
                        .lock()
                        .map_err(|e| format!("ScreenCaptureKit stop lock poisoned: {e}"))
                        .and_then(|guard| {
                            guard
                                .stop_capture()
                                .map_err(|e| format!("ScreenCaptureKit stop failed: {e:?}"))
                        })
                },
                SCK_STOP_TIMEOUT,
            );
            let mut waited_for_finalize = false;
            let finalize_outcome = if wait_for_finalize {
                waited_for_finalize = true;
                wait_for_slow_finalize(|timeout| finish.wait(timeout))
            } else {
                None
            };

            if let Some(Err(err)) = &finalize_outcome {
                eprintln!("[clips-tray] SCK finalize failed: {err}");
                return Err(format!(
                    "ScreenCaptureKit finalization callback failed: {err}"
                ));
            }

            if waited_for_finalize && finalize_outcome.is_none() {
                eprintln!(
                    "[clips-tray] SCK finalize timed out after {}s — moov atom may be missing",
                    (SCK_FINALIZE_TIMEOUT + SCK_FINALIZE_SLOW_GRACE).as_secs()
                );
            }

            if let Err(stop_err) = stop_result {
                if matches!(finalize_outcome.as_ref(), Some(Ok(()))) {
                    eprintln!(
                        "[clips-tray] ScreenCaptureKit stop_capture reported an error after finalize completed; continuing upload: {stop_err}"
                    );
                } else {
                    return Err(stop_err);
                }
            }

            Ok(())
        }
        #[cfg(test)]
        NativeFullscreenBackend::TestStream { save, .. } => {
            if let Some(save) = save.take() {
                let _ = save.recv();
            }
            Ok(())
        }
    }
}

fn verify_screencapture_output(
    path: &Path,
    status: Option<std::process::ExitStatus>,
) -> Result<(), String> {
    if let Some(status) = status.as_ref() {
        let acceptable = if status.success() {
            true
        } else {
            #[cfg(unix)]
            {
                use std::os::unix::process::ExitStatusExt;

                status.signal() == Some(2)
            }
            #[cfg(not(unix))]
            {
                false
            }
        };
        if !acceptable {
            let message = format!(
                "macOS screencapture fallback exited unsuccessfully ({status}) at {}. {}",
                path.display(),
                screen_capture_permission_message("saving the fallback recording")
            );
            eprintln!("[clips-tray] {message}");
            return Err(message);
        }
    }

    match std::fs::metadata(path) {
        Ok(metadata) if metadata.len() > 0 => Ok(()),
        Ok(_) => {
            let status_detail = status
                .map(|value| value.to_string())
                .unwrap_or_else(|| "unknown status".to_string());
            let message = format!(
                "macOS screencapture fallback produced an empty recording file ({status_detail}) at {}. {}",
                path.display(),
                screen_capture_permission_message("saving the fallback recording")
            );
            eprintln!("[clips-tray] {message}");
            Err(message)
        }
        Err(err) => {
            let status_detail = status
                .map(|value| value.to_string())
                .unwrap_or_else(|| "unknown status".to_string());
            let message = format!(
                "macOS screencapture fallback stopped without writing a recording file ({status_detail}) at {}: {err}. {}",
                path.display(),
                screen_capture_permission_message("saving the fallback recording")
            );
            eprintln!("[clips-tray] {message}");
            Err(message)
        }
    }
}

fn stop_screencapture(
    child: &mut Child,
    output_path: &Path,
    wait_for_finalize: bool,
) -> Result<(), String> {
    if let Some(status) = child
        .try_wait()
        .map_err(|e| format!("screencapture status check failed: {e}"))?
    {
        return if wait_for_finalize {
            verify_screencapture_output(output_path, Some(status))
        } else {
            Ok(())
        };
    }

    let pid = child.id().to_string();
    let _ = Command::new("/bin/kill")
        .arg("-INT")
        .arg(&pid)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();

    if !wait_for_finalize {
        let grace_deadline = Instant::now() + Duration::from_millis(250);
        while Instant::now() < grace_deadline {
            if child
                .try_wait()
                .map_err(|e| format!("screencapture wait failed: {e}"))?
                .is_some()
            {
                return Ok(());
            }
            std::thread::sleep(Duration::from_millis(25));
        }
        let _ = child.kill();
        let _ = child.wait();
        return Ok(());
    }

    let deadline = Instant::now() + Duration::from_secs(15);
    loop {
        if let Some(status) = child
            .try_wait()
            .map_err(|e| format!("screencapture wait failed: {e}"))?
        {
            return verify_screencapture_output(output_path, Some(status));
        }
        if Instant::now() >= deadline {
            let _ = child.kill();
            let _ = child.wait();
            return Err("Timed out stopping native screen recorder.".into());
        }
        std::thread::sleep(Duration::from_millis(100));
    }
}

pub(crate) async fn upload_finalized_native_artifact(
    app: &AppHandle,
    artifact: &FinalizedNativeArtifact,
    server_url: String,
    recording_id: String,
    auth_token: String,
    cookie: String,
    upload_mode: NativeUploadMode,
    has_audio: bool,
    has_camera: bool,
) -> Result<NativeFullscreenUploadResult, String> {
    let prepared = prepare_recording_file(
        app,
        &recording_id,
        &artifact.path,
        artifact.mime_type,
        artifact.width,
        artifact.height,
        Some(artifact.duration_ms),
        has_audio,
        artifact.mic_captured,
        artifact.system_audio_captured,
        artifact.capture_frame_rate,
        artifact.custom_pipeline,
        artifact.audio_cleanup_applied,
        artifact.own_storage,
    )?;
    let upload_result = upload_prepared_recording_file(
        app,
        &prepared,
        server_url,
        recording_id,
        auth_token,
        cookie,
        upload_mode,
        artifact.duration_ms,
        artifact.width,
        artifact.height,
        has_audio,
        has_camera,
        None,
        None,
        None,
        artifact.capture_frame_rate,
        artifact.started_at_ms,
        artifact.start_uncertainty_ms,
    )
    .await;
    if prepared.temporary {
        let _ = std::fs::remove_file(&prepared.path);
    }
    upload_result
}

fn cleanup_prepared_saved_recording_files(
    prepared: &PreparedRecordingFile,
    retry_combined_path: Option<PathBuf>,
) {
    if prepared.temporary {
        let _ = std::fs::remove_file(&prepared.path);
    }
    if let Some(path) = retry_combined_path {
        if path != prepared.path || !prepared.temporary {
            let _ = std::fs::remove_file(path);
        }
    }
}

fn prepare_saved_recording_file(
    app: &AppHandle,
    saved: &SavedNativeRecording,
) -> Result<(PreparedRecordingFile, Option<PathBuf>), String> {
    let retry_combined_path = if saved.segment_paths.len() > 1 {
        let output = retry_combined_recording_path(saved);
        let _ = std::fs::remove_file(&output);
        concat_saved_recording_segments(&saved.segment_paths, &output)?;
        Some(output)
    } else {
        None
    };
    let source_path = retry_combined_path
        .as_ref()
        .unwrap_or(&saved.file_path)
        .to_path_buf();
    let prepared = prepare_recording_file(
        app,
        &saved.recording_id,
        &source_path,
        &saved.mime_type,
        saved.width,
        saved.height,
        Some(saved.duration_ms),
        saved.has_audio,
        saved.mic_captured,
        saved.system_audio_captured,
        saved.capture_frame_rate,
        saved.custom_pipeline,
        saved.audio_cleanup_applied,
        saved.own_storage,
    )?;
    Ok((prepared, retry_combined_path))
}

fn retry_combined_recording_path(saved: &SavedNativeRecording) -> PathBuf {
    let stem = saved
        .file_path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("recording");
    saved
        .file_path
        .with_file_name(format!("{stem}-retry-combined.mp4"))
}

#[cfg(target_os = "macos")]
fn concat_saved_recording_segments(segments: &[PathBuf], output: &Path) -> Result<(), String> {
    concat_mp4_segments(segments, output)
}

#[cfg(not(target_os = "macos"))]
fn concat_saved_recording_segments(_segments: &[PathBuf], _output: &Path) -> Result<(), String> {
    Err("Segment concat is only available on macOS.".into())
}

#[cfg(target_os = "macos")]
fn probe_local_media_duration_ms(path: &Path) -> Result<u128, String> {
    use std::ffi::CString;

    use objc2::encode::{Encode, Encoding, RefEncode};
    use objc2::rc::Retained;
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2::{class, msg_send};

    #[repr(C)]
    #[derive(Copy, Clone)]
    struct CMTime {
        value: i64,
        timescale: i32,
        flags: u32,
        epoch: i64,
    }

    unsafe impl RefEncode for CMTime {
        const ENCODING_REF: Encoding = Encoding::Pointer(&Self::ENCODING);
    }
    unsafe impl Encode for CMTime {
        const ENCODING: Encoding = Encoding::Struct(
            "CMTime",
            &[i64::ENCODING, i32::ENCODING, u32::ENCODING, i64::ENCODING],
        );
    }

    let path_str = path
        .to_str()
        .ok_or_else(|| format!("recording path is not valid UTF-8: {}", path.display()))?;
    let path_cstr = CString::new(path_str)
        .map_err(|_| format!("recording path contains a null byte: {}", path.display()))?;
    let asset_class_name = CString::new("AVURLAsset").expect("static class name");
    let asset_class =
        AnyClass::get(&asset_class_name).ok_or_else(|| "AVURLAsset is unavailable".to_string())?;

    unsafe {
        let string_allocated: *mut AnyObject = msg_send![class!(NSString), alloc];
        let string_raw: *mut AnyObject =
            msg_send![string_allocated, initWithUTF8String: path_cstr.as_ptr()];
        let path_string = Retained::<AnyObject>::from_raw(string_raw)
            .ok_or_else(|| format!("could not represent recording path: {}", path.display()))?;
        let url_raw: *mut AnyObject = msg_send![class!(NSURL), fileURLWithPath: &*path_string];
        let url = Retained::<AnyObject>::retain(url_raw)
            .ok_or_else(|| format!("could not open recording path: {}", path.display()))?;
        let asset_raw: *mut AnyObject =
            msg_send![asset_class, URLAssetWithURL: &*url, options: std::ptr::null::<AnyObject>()];
        let asset = Retained::<AnyObject>::retain(asset_raw)
            .ok_or_else(|| format!("could not inspect local recording: {}", path.display()))?;
        let duration: CMTime = msg_send![&*asset, duration];
        if duration.flags & 1 == 0 || duration.timescale <= 0 || duration.value <= 0 {
            return Err(format!(
                "Clip may be incomplete. The local media duration could not be verified; the local backup was kept ({})",
                path.display()
            ));
        }
        let duration_ms = (i128::from(duration.value) * 1_000)
            .checked_div(i128::from(duration.timescale))
            .and_then(|value| u128::try_from(value).ok())
            .filter(|value| *value > 0)
            .ok_or_else(|| {
                "Clip may be incomplete. The local media duration was invalid; the local backup was kept."
                    .to_string()
            })?;
        Ok(duration_ms)
    }
}

#[cfg(not(target_os = "macos"))]
fn probe_local_media_duration_ms(_path: &Path) -> Result<u128, String> {
    Err("local media duration probing is only available on macOS".into())
}

async fn upload_prepared_recording_file(
    app: &AppHandle,
    prepared: &PreparedRecordingFile,
    server_url: String,
    recording_id: String,
    auth_token: String,
    cookie: String,
    upload_mode: NativeUploadMode,
    duration_ms: u128,
    width: Option<u32>,
    height: Option<u32>,
    has_audio: bool,
    has_camera: bool,
    upload_attempt_id: Option<String>,
    upload_generation_id: Option<String>,
    streaming_resume: Option<NativeStreamingResume>,
    capture_frame_rate: u32,
    started_at_ms: Option<i64>,
    start_uncertainty_ms: Option<u64>,
) -> Result<NativeFullscreenUploadResult, String> {
    #[cfg(target_os = "macos")]
    let verified_local_duration_ms = {
        let media_duration_ms = probe_local_media_duration_ms(&prepared.path)?;
        if !media_durations_materially_match(duration_ms, media_duration_ms) {
            return Err(format!(
                "Clip may be incomplete. The local media duration ({media_duration_ms} ms) did not match the recorded duration ({duration_ms} ms); the local backup was kept."
            ));
        }
        media_duration_ms
    };
    #[cfg(not(target_os = "macos"))]
    let verified_local_duration_ms = duration_ms;

    let total_bytes = prepared.bytes;
    let total_bytes_usize = usize::try_from(total_bytes)
        .map_err(|_| "Native recording is too large to upload on this system.".to_string())?;
    let total_chunks = (total_bytes_usize + UPLOAD_CHUNK_BYTES - 1) / UPLOAD_CHUNK_BYTES;
    let streaming_full_chunks = total_bytes_usize / UPLOAD_CHUNK_BYTES;
    let streaming_remainder = total_bytes_usize % UPLOAD_CHUNK_BYTES;
    let total_posts = if upload_mode == NativeUploadMode::Streaming {
        streaming_full_chunks + 1
    } else {
        total_chunks + 1
    };
    let resumed_bytes = streaming_resume
        .as_ref()
        .map(|resume| resume.bytes_received)
        .unwrap_or(0);
    emit_native_upload_progress(
        app,
        &recording_id,
        "uploading",
        if streaming_resume.is_some() {
            "Resuming upload"
        } else {
            "Uploading clip"
        },
        None,
        Some(resumed_bytes as f32 / total_bytes as f32),
    );
    eprintln!(
        "[clips-tray] native upload starting recording={recording_id} mode={} bytes={total_bytes} posts={total_posts}",
        upload_mode.label()
    );
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(180))
        .build()
        .map_err(|e| format!("upload client failed: {e}"))?;
    let mut file =
        File::open(&prepared.path).map_err(|e| format!("native recording open failed: {e}"))?;
    let verification_pending;
    let upload_attempt_id = upload_attempt_id.as_deref();
    let upload_generation_id = upload_generation_id.as_deref();
    let capture_metadata = native_capture_metadata_json(
        capture_frame_rate,
        width,
        height,
        started_at_ms,
        start_uncertainty_ms,
    );

    if upload_mode == NativeUploadMode::Streaming {
        let resume = streaming_resume.unwrap_or(NativeStreamingResume {
            bytes_received: 0,
            next_chunk_index: 0,
            attempt_id: None,
            upload_generation_id: None,
        });
        file.seek(SeekFrom::Start(resume.bytes_received))
            .map_err(|e| format!("native recording seek failed: {e}"))?;
        for index in resume.next_chunk_index..streaming_full_chunks {
            let mut buffer = vec![0_u8; UPLOAD_CHUNK_BYTES];
            file.read_exact(&mut buffer)
                .map_err(|e| format!("native recording read failed: {e}"))?;
            tokio::select! {
                result = send_upload_post_with_attempt(
                &client,
                &server_url,
                &recording_id,
                &auth_token,
                &cookie,
                index,
                total_posts,
                false,
                None,
                &prepared.mime_type,
                width,
                height,
                has_audio,
                has_camera,
                upload_mode,
                false,
                None,
                None,
                upload_attempt_id,
                upload_generation_id,
                buffer,
                ) => result,
                _ = wait_for_native_upload_retry_cancel(&recording_id) => {
                    Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string())
                }
            }?;
            emit_native_upload_progress(
                app,
                &recording_id,
                "uploading",
                "Uploading clip",
                None,
                Some((index + 1) as f32 / total_posts as f32),
            );
        }

        let mut final_body = vec![0_u8; streaming_remainder];
        if streaming_remainder > 0 {
            file.read_exact(&mut final_body)
                .map_err(|e| format!("native recording read failed: {e}"))?;
        }

        emit_native_upload_progress(
            app,
            &recording_id,
            "processing",
            "Uploading clip",
            None,
            Some(streaming_full_chunks as f32 / total_posts as f32),
        );
        verification_pending = tokio::select! {
            result = send_upload_post_with_attempt(
            &client,
            &server_url,
            &recording_id,
            &auth_token,
            &cookie,
            streaming_full_chunks,
            total_posts,
            true,
            Some(verified_local_duration_ms),
            &prepared.mime_type,
            width,
            height,
            has_audio,
            has_camera,
            upload_mode,
            prepared.locally_transcoded,
            Some(total_bytes),
            Some(&capture_metadata),
            upload_attempt_id,
            upload_generation_id,
            final_body,
            ) => result,
            _ = wait_for_native_upload_retry_cancel(&recording_id) => {
                Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string())
            }
        }?;
    } else {
        for index in 0..total_chunks {
            let mut buffer = vec![0_u8; UPLOAD_CHUNK_BYTES];
            let read = file
                .read(&mut buffer)
                .map_err(|e| format!("native recording read failed: {e}"))?;
            if read == 0 {
                return Err("Native recording ended before all chunks were read.".into());
            }
            buffer.truncate(read);
            tokio::select! {
                result = send_upload_post_with_attempt(
                &client,
                &server_url,
                &recording_id,
                &auth_token,
                &cookie,
                index,
                total_posts,
                false,
                None,
                &prepared.mime_type,
                width,
                height,
                has_audio,
                has_camera,
                upload_mode,
                false,
                None,
                None,
                upload_attempt_id,
                upload_generation_id,
                buffer,
                ) => result,
                _ = wait_for_native_upload_retry_cancel(&recording_id) => {
                    Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string())
                }
            }?;
            emit_native_upload_progress(
                app,
                &recording_id,
                "uploading",
                "Uploading clip",
                None,
                Some((index + 1) as f32 / total_posts as f32),
            );
        }

        emit_native_upload_progress(
            app,
            &recording_id,
            "processing",
            "Uploading clip",
            None,
            Some(total_chunks as f32 / total_posts as f32),
        );
        verification_pending = tokio::select! {
            result = send_upload_post_with_attempt(
            &client,
            &server_url,
            &recording_id,
            &auth_token,
            &cookie,
            total_chunks,
            total_posts,
            true,
            Some(verified_local_duration_ms),
            &prepared.mime_type,
            width,
            height,
            has_audio,
            has_camera,
            upload_mode,
            prepared.locally_transcoded,
            Some(total_bytes),
            Some(&capture_metadata),
            upload_attempt_id,
            upload_generation_id,
            Vec::new(),
            ) => result,
            _ = wait_for_native_upload_retry_cancel(&recording_id) => {
                Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string())
            }
        }?;
    }

    emit_native_upload_progress(
        app,
        &recording_id,
        "opening",
        "Uploading clip",
        None,
        Some(1.0),
    );
    Ok(NativeFullscreenUploadResult {
        recording_id,
        duration_ms: verified_local_duration_ms,
        width,
        height,
        bytes: total_bytes,
        verification_pending,
    })
}

async fn get_native_retry_upload_plan(
    app: &AppHandle,
    server_url: &str,
    recording_id: &str,
    local_bytes: u64,
    exact_local_stream: bool,
    claimed_attempt_id: &str,
    auth_token: &str,
    cookie: &str,
) -> Result<NativeRetryUploadPlan, String> {
    let base = server_url.trim_end_matches('/');
    let mut url = url::Url::parse(&format!("{base}/api/uploads/{recording_id}/resume"))
        .map_err(|e| format!("invalid upload resume URL: {e}"))?;
    url.query_pairs_mut()
        .append_pair("attemptId", claimed_attempt_id);
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| format!("upload resume client failed: {e}"))?;
    let mut request = client
        .get(url)
        .header("X-Request-Source", "clips-desktop")
        .header("Accept", "application/json");
    if !auth_token.trim().is_empty() {
        request = request.bearer_auth(auth_token.trim());
    }
    if !cookie.trim().is_empty() {
        request = request.header("Cookie", cookie.trim());
    }
    let deadline = tokio::time::Instant::now() + Duration::from_secs(5 * 60);
    loop {
        if native_upload_retry_cancelled(recording_id) {
            return Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string());
        }
        let response = tokio::select! {
            response = request
                .try_clone()
                .ok_or_else(|| "native recording resume request could not be retried".to_string())?
                .send() => response.map_err(|e| format!("native recording resume check failed: {e}"))?,
            _ = wait_for_native_upload_retry_cancel(recording_id) => {
                return Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string());
            }
        };
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        let parsed = serde_json::from_str::<NativeUploadResumeResponse>(&body);
        if !status.is_success() {
            if let Ok(conflict) = &parsed {
                if let Some(delay) = native_retry_conflict_delay(conflict) {
                    if tokio::time::Instant::now() + delay <= deadline {
                        emit_native_upload_progress(
                            app,
                            recording_id,
                            "uploading",
                            "Waiting for prior retry",
                            None,
                            None,
                        );
                        tokio::select! {
                            _ = tokio::time::sleep(delay) => {}
                            _ = wait_for_native_upload_retry_cancel(recording_id) => {
                                return Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string());
                            }
                        }
                        continue;
                    }
                    return Err(
                        "Another upload retry is still active. Wait a moment and try again"
                            .to_string(),
                    );
                }
                if conflict.reason.as_deref() == Some("retry_claim_liveness_unavailable") {
                    return Err(
                        "Clips could not verify whether another retry is active".to_string()
                    );
                }
            }
            return Err(format!("native recording resume check failed ({status})"));
        }
        let response = parsed.map_err(|_| {
            "native recording resume check returned an unreadable response".to_string()
        })?;
        if response.resumable && response.attempt_id.as_deref() != Some(claimed_attempt_id) {
            return Err(
                "native recording resume check did not acknowledge its attempt claim".to_string(),
            );
        }
        let recovery_enabled = response.recovery_enabled;
        let rollback_attempt_id = response.attempt_id.clone();
        let rollback_generation_id = response.upload_generation_id.clone();
        return Ok(preserve_native_retry_fence_during_rollback(
            plan_native_retry_upload(response, local_bytes, exact_local_stream),
            recovery_enabled,
            rollback_attempt_id,
            rollback_generation_id,
        ));
    }
}

fn preserve_native_retry_fence_during_rollback(
    mut plan: NativeRetryUploadPlan,
    recovery_enabled: bool,
    acknowledged_attempt_id: Option<String>,
    upload_generation_id: Option<String>,
) -> NativeRetryUploadPlan {
    if !recovery_enabled {
        if let NativeRetryUploadPlan::Restart {
            attempt_id,
            upload_generation_id: planned_generation_id,
        } = &mut plan
        {
            *attempt_id = acknowledged_attempt_id;
            *planned_generation_id = upload_generation_id;
        }
    }
    plan
}

fn native_retry_conflict_delay(response: &NativeUploadResumeResponse) -> Option<Duration> {
    if response.resumable
        || !response.recovery_enabled
        || response.reason.as_deref() != Some("retry_already_active")
    {
        return None;
    }
    response
        .retry_after_ms
        .map(|delay| Duration::from_millis(delay.clamp(250, 30_000)))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NativeUploadErrorReceipt {
    restart_required: Option<bool>,
    recovery_enabled: Option<bool>,
}

fn is_native_upload_restart_required(status: reqwest::StatusCode, body: &str) -> bool {
    status == reqwest::StatusCode::CONFLICT
        && serde_json::from_str::<NativeUploadErrorReceipt>(body)
            .ok()
            .and_then(|receipt| receipt.restart_required)
            == Some(true)
}

fn is_native_upload_unfenced_restart_required(status: reqwest::StatusCode, body: &str) -> bool {
    status == reqwest::StatusCode::CONFLICT
        && serde_json::from_str::<NativeUploadErrorReceipt>(body)
            .ok()
            .is_some_and(|receipt| {
                receipt.restart_required == Some(true) && receipt.recovery_enabled == Some(false)
            })
}

fn native_upload_restart_required(result: &Result<NativeFullscreenUploadResult, String>) -> bool {
    matches!(result, Err(error) if error == NATIVE_UPLOAD_RESTART_REQUIRED || error == NATIVE_UPLOAD_UNFENCED_RESTART_REQUIRED)
}

fn native_replay_attempt_id(
    result: &Result<NativeFullscreenUploadResult, String>,
    active_attempt_id: Option<&str>,
) -> Option<String> {
    if matches!(result, Err(error) if error == NATIVE_UPLOAD_UNFENCED_RESTART_REQUIRED) {
        None
    } else {
        active_attempt_id.map(str::to_string)
    }
}

fn native_retry_attempt_id() -> String {
    let counter = NATIVE_RETRY_CLAIM_COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("native-{:x}-{:x}", Utc::now().timestamp_millis(), counter)
}

fn saved_native_retry_attempt_id(attempt_id: &mut Option<String>) -> String {
    if let Some(existing) = attempt_id
        .as_deref()
        .filter(|existing| !existing.trim().is_empty())
    {
        return existing.to_string();
    }
    let claimed_attempt_id = native_retry_attempt_id();
    *attempt_id = Some(claimed_attempt_id.clone());
    claimed_attempt_id
}

fn plan_native_retry_upload(
    response: NativeUploadResumeResponse,
    local_bytes: u64,
    exact_local_stream: bool,
) -> NativeRetryUploadPlan {
    if !response.recovery_enabled {
        return NativeRetryUploadPlan::Restart {
            attempt_id: None,
            upload_generation_id: None,
        };
    }

    match response.status.as_deref() {
        Some("ready") | Some("processing") => {
            return NativeRetryUploadPlan::Reconcile;
        }
        _ => {}
    }

    let Some(bytes_received) = response.bytes_received else {
        return NativeRetryUploadPlan::Restart {
            attempt_id: response.attempt_id,
            upload_generation_id: response.upload_generation_id,
        };
    };
    let Some(next_chunk_index) = response.next_chunk_index else {
        return NativeRetryUploadPlan::Restart {
            attempt_id: response.attempt_id,
            upload_generation_id: response.upload_generation_id,
        };
    };
    let Ok(next_chunk_index) = usize::try_from(next_chunk_index) else {
        return NativeRetryUploadPlan::Restart {
            attempt_id: response.attempt_id,
            upload_generation_id: response.upload_generation_id,
        };
    };
    let aligned = bytes_received % UPLOAD_CHUNK_BYTES as u64 == 0;
    let consistent_index = next_chunk_index as u64 == bytes_received / UPLOAD_CHUNK_BYTES as u64;
    if response.resumable
        && response.upload_mode.as_deref() == Some("streaming")
        && exact_local_stream
        && bytes_received <= local_bytes
        && aligned
        && consistent_index
    {
        return NativeRetryUploadPlan::Resume(NativeStreamingResume {
            bytes_received,
            next_chunk_index,
            attempt_id: response.attempt_id,
            upload_generation_id: response.upload_generation_id,
        });
    }

    NativeRetryUploadPlan::Restart {
        attempt_id: response.attempt_id,
        upload_generation_id: response.upload_generation_id,
    }
}

async fn interrupt_native_retry_upload(
    server_url: &str,
    recording_id: &str,
    detail: &str,
    attempt_id: Option<&str>,
    upload_generation_id: Option<&str>,
    auth_token: &str,
    cookie: &str,
) {
    let base = server_url.trim_end_matches('/');
    let Ok(url) = url::Url::parse(&format!("{base}/api/uploads/{recording_id}/interrupt")) else {
        return;
    };
    let Ok(client) = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
    else {
        return;
    };
    let mut request = client
        .post(url)
        .header("Content-Type", "application/json")
        .header("X-Request-Source", "clips-desktop")
        .json(&native_retry_interruption_payload(
            detail,
            attempt_id,
            upload_generation_id,
        ));
    if !auth_token.trim().is_empty() {
        request = request.bearer_auth(auth_token.trim());
    }
    if !cookie.trim().is_empty() {
        request = request.header("Cookie", cookie.trim());
    }
    match request.send().await {
        Ok(response) if response.status().is_success() => {
            eprintln!("[clips-tray] native retry interruption recorded for {recording_id}");
        }
        Ok(response) => {
            eprintln!(
                "[clips-tray] native retry interruption rejected for {recording_id}: {}",
                response.status()
            );
        }
        Err(err) => {
            eprintln!(
                "[clips-tray] native retry interruption could not be recorded for {recording_id}: {err}"
            );
        }
    }
}

fn native_retry_interruption_payload(
    detail: &str,
    attempt_id: Option<&str>,
    upload_generation_id: Option<&str>,
) -> serde_json::Value {
    serde_json::json!({
        "detail": detail.chars().take(1000).collect::<String>(),
        "attemptId": attempt_id.filter(|value| !value.trim().is_empty()),
        "uploadGenerationId": upload_generation_id.filter(|value| !value.trim().is_empty()),
    })
}

#[cfg(test)]
mod native_retry_upload_plan_tests {
    use super::{
        accept_native_retry_reset, clear_native_upload_retry_cancelled,
        is_native_upload_restart_required, is_native_upload_unfenced_restart_required,
        native_fullscreen_recording_cancel_retry, native_replay_attempt_id,
        native_retry_attempt_id, native_retry_conflict_delay, native_retry_interruption_payload,
        native_upload_retry_cancelled, plan_native_retry_upload,
        preserve_native_retry_fence_during_rollback, saved_native_retry_attempt_id,
        take_native_upload_retry_cancelled, upload_url, NativeFullscreenUploadResult,
        NativeRetryUploadPlan, NativeUploadResetResponse, NativeUploadResumeResponse,
        NATIVE_UPLOAD_RESTART_REQUIRED, NATIVE_UPLOAD_RETRY_CANCELLED,
        NATIVE_UPLOAD_UNFENCED_RESTART_REQUIRED, UPLOAD_CHUNK_BYTES,
    };

    #[test]
    fn consumes_a_cancellation_that_arrives_before_retry_startup() {
        let recording_id = "pre-start-cancel-recording".to_string();
        assert!(!take_native_upload_retry_cancelled(&recording_id));

        native_fullscreen_recording_cancel_retry(recording_id.clone())
            .expect("record pre-start cancellation");
        assert!(native_upload_retry_cancelled(&recording_id));
        assert!(take_native_upload_retry_cancelled(&recording_id));
        assert!(!native_upload_retry_cancelled(&recording_id));
    }

    #[test]
    fn clears_a_cancelled_native_upload_after_it_finishes() {
        let recording_id = "finished-cancelled-recording".to_string();
        native_fullscreen_recording_cancel_retry(recording_id.clone())
            .expect("record cancellation");

        clear_native_upload_retry_cancelled(&recording_id);

        assert!(!native_upload_retry_cancelled(&recording_id));
    }

    #[test]
    fn cancellation_after_a_committed_reset_preserves_the_authoritative_response() {
        let reset = NativeUploadResetResponse {
            upload_mode: Some("streaming".to_string()),
            upload_generation_id: Some("generation-after-reset".to_string()),
        };

        assert_eq!(
            accept_native_retry_reset(reset, true),
            Err(NATIVE_UPLOAD_RETRY_CANCELLED.to_string())
        );
        assert_eq!(
            accept_native_retry_reset(
                NativeUploadResetResponse {
                    upload_mode: Some("streaming".to_string()),
                    upload_generation_id: Some("generation-after-reset".to_string()),
                },
                false,
            )
            .expect("retry may re-enter the committed reset fence")
            .upload_generation_id
            .as_deref(),
            Some("generation-after-reset")
        );
    }

    fn response(bytes_received: u64, next_chunk_index: u64) -> NativeUploadResumeResponse {
        NativeUploadResumeResponse {
            resumable: true,
            recovery_enabled: true,
            status: Some("uploading".to_string()),
            upload_mode: Some("streaming".to_string()),
            bytes_received: Some(bytes_received),
            next_chunk_index: Some(next_chunk_index),
            attempt_id: Some("attempt-1".to_string()),
            upload_generation_id: Some("generation-1".to_string()),
            reason: None,
            retry_after_ms: None,
        }
    }

    #[test]
    fn resumes_only_an_aligned_prefix_of_the_exact_local_stream() {
        let plan = plan_native_retry_upload(
            response((UPLOAD_CHUNK_BYTES * 2) as u64, 2),
            (UPLOAD_CHUNK_BYTES * 3 + 1) as u64,
            true,
        );
        assert!(matches!(
            plan,
            NativeRetryUploadPlan::Resume(resume)
                if resume.bytes_received == (UPLOAD_CHUNK_BYTES * 2) as u64
                    && resume.next_chunk_index == 2
                    && resume.attempt_id.as_deref() == Some("attempt-1")
        ));
    }

    #[test]
    fn restarts_for_a_transcoded_or_contradictory_resume_response() {
        let transcoded = plan_native_retry_upload(
            response(UPLOAD_CHUNK_BYTES as u64, 1),
            (UPLOAD_CHUNK_BYTES * 2) as u64,
            false,
        );
        assert!(matches!(transcoded, NativeRetryUploadPlan::Restart { .. }));

        let contradictory = plan_native_retry_upload(
            response(UPLOAD_CHUNK_BYTES as u64, 0),
            (UPLOAD_CHUNK_BYTES * 2) as u64,
            true,
        );
        assert!(matches!(
            contradictory,
            NativeRetryUploadPlan::Restart { .. }
        ));
    }

    #[test]
    fn restarts_without_a_claim_when_resumable_retry_is_disabled() {
        let plan = plan_native_retry_upload(
            NativeUploadResumeResponse {
                resumable: false,
                recovery_enabled: false,
                status: None,
                upload_mode: None,
                bytes_received: None,
                next_chunk_index: None,
                attempt_id: Some("ignored-attempt".to_string()),
                upload_generation_id: Some("ignored-generation".to_string()),
                reason: Some("feature_disabled".to_string()),
                retry_after_ms: None,
            },
            UPLOAD_CHUNK_BYTES as u64,
            true,
        );

        assert!(matches!(
            plan,
            NativeRetryUploadPlan::Restart {
                attempt_id: None,
                ..
            }
        ));
    }

    #[test]
    fn preserves_an_existing_fence_when_resumable_retry_is_disabled() {
        let plan = preserve_native_retry_fence_during_rollback(
            NativeRetryUploadPlan::Restart {
                attempt_id: None,
                upload_generation_id: None,
            },
            false,
            Some("attempt-1".to_string()),
            Some("generation-1".to_string()),
        );
        assert!(matches!(
            plan,
            NativeRetryUploadPlan::Restart {
                attempt_id: Some(attempt_id),
                upload_generation_id: Some(generation_id),
            } if attempt_id == "attempt-1" && generation_id == "generation-1"
        ));
    }

    #[test]
    fn keeps_an_unacknowledged_legacy_restart_unfenced_when_resumable_retry_is_disabled() {
        let plan = preserve_native_retry_fence_during_rollback(
            NativeRetryUploadPlan::Restart {
                attempt_id: None,
                upload_generation_id: None,
            },
            false,
            None,
            None,
        );
        assert!(matches!(
            plan,
            NativeRetryUploadPlan::Restart {
                attempt_id: None,
                upload_generation_id: None,
            }
        ));
    }

    #[test]
    fn preserves_an_acknowledged_legacy_attempt_without_a_generation() {
        let plan = preserve_native_retry_fence_during_rollback(
            NativeRetryUploadPlan::Restart {
                attempt_id: None,
                upload_generation_id: None,
            },
            false,
            Some("attempt-1".to_string()),
            None,
        );
        assert!(matches!(
            plan,
            NativeRetryUploadPlan::Restart {
                attempt_id: Some(attempt_id),
                upload_generation_id: None,
            } if attempt_id == "attempt-1"
        ));
    }

    #[test]
    fn reconciles_terminal_resume_without_an_attempt_echo() {
        let terminal = plan_native_retry_upload(
            NativeUploadResumeResponse {
                resumable: false,
                recovery_enabled: true,
                status: Some("ready".to_string()),
                upload_mode: None,
                bytes_received: None,
                next_chunk_index: None,
                attempt_id: None,
                upload_generation_id: None,
                reason: None,
                retry_after_ms: None,
            },
            UPLOAD_CHUNK_BYTES as u64,
            true,
        );
        assert!(matches!(terminal, NativeRetryUploadPlan::Reconcile));
    }

    #[test]
    fn claimed_restart_carries_its_attempt_id_to_buffered_posts() {
        let claimed_attempt_id = native_retry_attempt_id();
        assert!(claimed_attempt_id.len() >= 16);
        assert!(claimed_attempt_id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'_' | b'-')));

        let restart = plan_native_retry_upload(
            NativeUploadResumeResponse {
                resumable: true,
                recovery_enabled: true,
                status: Some("uploading".to_string()),
                upload_mode: Some("buffered".to_string()),
                bytes_received: Some(0),
                next_chunk_index: Some(0),
                attempt_id: Some(claimed_attempt_id.clone()),
                upload_generation_id: Some("generation-1".to_string()),
                reason: None,
                retry_after_ms: None,
            },
            UPLOAD_CHUNK_BYTES as u64,
            true,
        );
        assert!(matches!(
            restart,
            NativeRetryUploadPlan::Restart { ref attempt_id, .. }
                if attempt_id.as_deref() == Some(claimed_attempt_id.as_str())
        ));

        let url = upload_url(
            "https://clips.example",
            "recording-1",
            0,
            2,
            false,
            None,
            "video/mp4",
            None,
            None,
            true,
            false,
            false,
            None,
            Some(&claimed_attempt_id),
            Some("generation-1"),
        )
        .expect("buffered upload URL");
        let query = url::Url::parse(&url)
            .expect("valid buffered upload URL")
            .query_pairs()
            .find(|(key, _)| key == "attemptId")
            .map(|(_, value)| value.into_owned());
        assert_eq!(query.as_deref(), Some(claimed_attempt_id.as_str()));
    }

    #[test]
    fn persists_the_same_retry_claim_across_later_retries() {
        let mut saved_attempt_id = None;
        let first = saved_native_retry_attempt_id(&mut saved_attempt_id);
        let later = saved_native_retry_attempt_id(&mut saved_attempt_id);
        assert_eq!(first, later);
        assert_eq!(saved_attempt_id.as_deref(), Some(first.as_str()));
    }

    #[test]
    fn waits_only_for_a_typed_bounded_retry_conflict() {
        let conflict = NativeUploadResumeResponse {
            resumable: false,
            recovery_enabled: true,
            status: Some("uploading".to_string()),
            upload_mode: None,
            bytes_received: None,
            next_chunk_index: None,
            attempt_id: None,
            upload_generation_id: None,
            reason: Some("retry_already_active".to_string()),
            retry_after_ms: Some(60_000),
        };
        assert_eq!(
            native_retry_conflict_delay(&conflict),
            Some(std::time::Duration::from_secs(30))
        );

        let mut untyped = conflict;
        untyped.retry_after_ms = None;
        assert_eq!(native_retry_conflict_delay(&untyped), None);
    }

    #[test]
    fn reports_retry_interruptions_with_or_without_a_fencing_claim() {
        let unfenced = native_retry_interruption_payload("upload failed", None, None);
        assert_eq!(unfenced["detail"], "upload failed");
        assert!(unfenced["attemptId"].is_null());

        let fenced = native_retry_interruption_payload(
            "upload failed",
            Some("attempt-1"),
            Some("generation-1"),
        );
        assert_eq!(fenced["attemptId"], "attempt-1");
        assert_eq!(fenced["uploadGenerationId"], "generation-1");
    }

    #[test]
    fn recognizes_only_the_structured_conflict_restart_signal() {
        assert!(is_native_upload_restart_required(
            reqwest::StatusCode::CONFLICT,
            r#"{"restartRequired":true}"#,
        ));
        assert!(!is_native_upload_restart_required(
            reqwest::StatusCode::CONFLICT,
            r#"{"restartRequired":false}"#,
        ));
        assert!(!is_native_upload_restart_required(
            reqwest::StatusCode::BAD_REQUEST,
            r#"{"restartRequired":true}"#,
        ));
        assert!(is_native_upload_unfenced_restart_required(
            reqwest::StatusCode::CONFLICT,
            r#"{"restartRequired":true,"recoveryEnabled":false}"#,
        ));
        assert!(!is_native_upload_unfenced_restart_required(
            reqwest::StatusCode::CONFLICT,
            r#"{"restartRequired":true}"#,
        ));
    }

    #[test]
    fn drops_the_retry_claim_for_a_feature_disabled_replay() {
        let disabled: Result<NativeFullscreenUploadResult, String> =
            Err(NATIVE_UPLOAD_UNFENCED_RESTART_REQUIRED.to_string());
        assert_eq!(native_replay_attempt_id(&disabled, Some("attempt-1")), None);

        let expired: Result<NativeFullscreenUploadResult, String> =
            Err(NATIVE_UPLOAD_RESTART_REQUIRED.to_string());
        assert_eq!(
            native_replay_attempt_id(&expired, Some("attempt-1")).as_deref(),
            Some("attempt-1")
        );
    }
}

async fn reset_upload_chunks(
    server_url: &str,
    recording_id: &str,
    mime_type: &str,
    attempt_id: Option<&str>,
    upload_generation_id: Option<&str>,
    auth_token: &str,
    cookie: &str,
) -> Result<NativeUploadResetResponse, String> {
    let base = server_url.trim_end_matches('/');
    let url = url::Url::parse(&format!("{base}/api/uploads/{recording_id}/reset-chunks"))
        .map_err(|e| format!("invalid reset URL: {e}"))?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| format!("upload reset client failed: {e}"))?;
    let mut request = client
        .post(url)
        .header("Content-Type", "application/json")
        .header("X-Request-Source", "clips-desktop")
        .json(&serde_json::json!({
            "requestStreaming": true,
            "mimeType": mime_type,
            "attemptId": attempt_id,
            "uploadGenerationId": upload_generation_id,
        }));
    let trimmed_token = auth_token.trim();
    if !trimmed_token.is_empty() {
        request = request.bearer_auth(trimmed_token);
    }
    let trimmed_cookie = cookie.trim();
    if !trimmed_cookie.is_empty() {
        request = request.header("Cookie", trimmed_cookie);
    }

    let response = request
        .send()
        .await
        .map_err(|e| format!("native recording retry setup failed: {e}"))?;
    let status = response.status();
    let body = response.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(format!(
            "native recording retry setup returned {status}: {}",
            body.chars().take(400).collect::<String>()
        ));
    }
    let reset: NativeUploadResetResponse = serde_json::from_str(&body)
        .map_err(|_| "native recording retry setup returned an unreadable response".to_string())?;
    if attempt_id.is_some() && reset.upload_generation_id.is_none() {
        return Err("native recording retry setup returned no upload generation".to_string());
    }
    Ok(reset)
}

async fn send_upload_post_with_attempt(
    client: &reqwest::Client,
    server_url: &str,
    recording_id: &str,
    auth_token: &str,
    cookie: &str,
    index: usize,
    total: usize,
    is_final: bool,
    duration_ms: Option<u128>,
    mime_type: &str,
    width: Option<u32>,
    height: Option<u32>,
    has_audio: bool,
    has_camera: bool,
    upload_mode: NativeUploadMode,
    locally_transcoded: bool,
    expected_source_bytes: Option<u64>,
    capture_metadata: Option<&str>,
    attempt_id: Option<&str>,
    upload_generation_id: Option<&str>,
    body: Vec<u8>,
) -> Result<bool, String> {
    let body_len = body.len();
    let url = upload_url(
        server_url,
        recording_id,
        index,
        total,
        is_final,
        duration_ms,
        mime_type,
        width,
        height,
        has_audio,
        has_camera,
        locally_transcoded,
        capture_metadata,
        attempt_id,
        upload_generation_id,
    )?;
    eprintln!(
        "[clips-tray] native upload post start recording={recording_id} mode={} index={index}/{total} final={is_final} bytes={body_len}",
        upload_mode.label()
    );
    let mut request = client
        .post(url)
        .header("Content-Type", mime_type)
        .header("X-Request-Source", "clips-desktop")
        .body(body);
    let trimmed_token = auth_token.trim();
    if !trimmed_token.is_empty() {
        request = request.bearer_auth(trimmed_token);
    }
    let trimmed_cookie = cookie.trim();
    if !trimmed_cookie.is_empty() {
        request = request.header("Cookie", trimmed_cookie);
    }

    let response = request
        .send()
        .await
        .map_err(|e| format!("native recording upload failed: {e}"))?;
    let status = response.status();
    let body = response.text().await.unwrap_or_default();
    eprintln!(
        "[live-upload] POST chunk #{index} (final={is_final}) -> {status} for {recording_id}"
    );
    if !status.is_success() {
        if is_native_upload_restart_required(status, &body) {
            return Err(
                if is_native_upload_unfenced_restart_required(status, &body) {
                    NATIVE_UPLOAD_UNFENCED_RESTART_REQUIRED.to_string()
                } else {
                    NATIVE_UPLOAD_RESTART_REQUIRED.to_string()
                },
            );
        }
        return Err(format!(
            "native recording upload returned {status}: {}",
            body.chars().take(400).collect::<String>()
        ));
    }
    let verification_pending = if is_final {
        verify_native_finalize_receipt(
            &body,
            expected_source_bytes.ok_or_else(|| {
                "Clip may be incomplete: final upload had no local byte count".to_string()
            })?,
            duration_ms.ok_or_else(|| {
                "Clip may be incomplete: final upload had no local duration".to_string()
            })?,
        )?
    } else {
        false
    };
    eprintln!(
        "[clips-tray] native upload post ok recording={recording_id} mode={} index={index}/{total} final={is_final}",
        upload_mode.label()
    );
    Ok(verification_pending)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NativeFinalizeReceipt {
    ok: bool,
    finalized: bool,
    status: Option<String>,
    verification_pending: Option<bool>,
    source_size_bytes: Option<u64>,
    duration_ms: Option<u128>,
}

fn verify_native_finalize_receipt(
    body: &str,
    expected_source_bytes: u64,
    expected_duration_ms: u128,
) -> Result<bool, String> {
    let receipt: NativeFinalizeReceipt = serde_json::from_str(body).map_err(|_| {
        "Clip may be incomplete. The final upload receipt was unreadable; the local backup was kept."
            .to_string()
    })?;
    let ready = receipt.ok && receipt.finalized && receipt.status.as_deref() == Some("ready");
    let processing = receipt.ok
        && !receipt.finalized
        && receipt.status.as_deref() == Some("processing")
        && receipt.verification_pending == Some(true);
    if !ready && !processing {
        return Err(
            "Clip may be incomplete. Finalization was not confirmed; the local backup was kept."
                .to_string(),
        );
    }
    if receipt.source_size_bytes != Some(expected_source_bytes) {
        return Err(format!(
            "Clip may be incomplete. The server did not confirm all {expected_source_bytes} source bytes; the local backup was kept."
        ));
    }
    let actual_duration_ms = receipt.duration_ms.unwrap_or(0);
    if !media_durations_materially_match(expected_duration_ms, actual_duration_ms) {
        return Err(
            "Clip may be incomplete. The uploaded duration did not match the local recording; the local backup was kept."
                .to_string(),
        );
    }
    Ok(processing)
}

fn media_durations_materially_match(expected_ms: u128, actual_ms: u128) -> bool {
    if expected_ms == 0 || actual_ms == 0 {
        return false;
    }
    let tolerance_ms = 5_000_u128.max(expected_ms / 50);
    actual_ms.abs_diff(expected_ms) <= tolerance_ms
}

#[cfg(test)]
mod native_finalize_receipt_tests {
    use super::{
        media_durations_materially_match, native_capture_metadata_json,
        should_preserve_source_timeline, verify_native_finalize_receipt,
    };

    #[test]
    fn motion_capture_metadata_preserves_the_source_timeline_contract() {
        assert!(should_preserve_source_timeline(60));
        assert!(!should_preserve_source_timeline(24));

        let metadata = native_capture_metadata_json(
            60,
            Some(1280),
            Some(720),
            Some(1_725_000_000_000),
            Some(1),
        );
        let parsed: serde_json::Value = serde_json::from_str(&metadata).unwrap();
        assert_eq!(parsed["captureMode"], "motion");
        assert_eq!(parsed["requestedFrameRate"], 60);
        assert_eq!(parsed["observedFrameRate"], serde_json::Value::Null);
        assert_eq!(parsed["startClockSource"], "native-recorder-start");
    }

    #[test]
    fn compares_measured_media_duration_with_a_bounded_tolerance() {
        assert!(media_durations_materially_match(1_592_773, 1_593_259));
        assert!(media_durations_materially_match(10_000, 15_000));
        assert!(!media_durations_materially_match(10_000, 15_001));
        assert!(!media_durations_materially_match(0, 10_000));
        assert!(!media_durations_materially_match(10_000, 0));
    }

    #[test]
    fn accepts_matching_ready_and_pending_verification_receipts() {
        let ready = r#"{"ok":true,"finalized":true,"status":"ready","sourceSizeBytes":581614005,"durationMs":1593259}"#;
        assert_eq!(
            verify_native_finalize_receipt(ready, 581_614_005, 1_592_773),
            Ok(false)
        );

        let processing = r#"{"ok":true,"finalized":false,"status":"processing","verificationPending":true,"sourceSizeBytes":581614005,"durationMs":1593259}"#;
        assert_eq!(
            verify_native_finalize_receipt(processing, 581_614_005, 1_592_773),
            Ok(true)
        );

        let short = r#"{"ok":true,"finalized":true,"status":"ready","sourceSizeBytes":581614005,"durationMs":483000}"#;
        assert!(
            verify_native_finalize_receipt(short, 581_614_005, 1_592_773)
                .unwrap_err()
                .contains("duration")
        );

        let partial = r#"{"ok":true,"finalized":true,"status":"ready","sourceSizeBytes":183000000,"durationMs":1592773}"#;
        assert!(
            verify_native_finalize_receipt(partial, 581_614_005, 1_592_773)
                .unwrap_err()
                .contains("581614005")
        );
    }
}

fn upload_url(
    server_url: &str,
    recording_id: &str,
    index: usize,
    total: usize,
    is_final: bool,
    duration_ms: Option<u128>,
    mime_type: &str,
    width: Option<u32>,
    height: Option<u32>,
    has_audio: bool,
    has_camera: bool,
    locally_transcoded: bool,
    capture_metadata: Option<&str>,
    attempt_id: Option<&str>,
    upload_generation_id: Option<&str>,
) -> Result<String, String> {
    let base = server_url.trim_end_matches('/');
    let mut url = url::Url::parse(&format!("{base}/api/uploads/{recording_id}/chunk"))
        .map_err(|e| format!("invalid upload URL: {e}"))?;
    {
        let mut query = url.query_pairs_mut();
        query
            .append_pair("index", &index.to_string())
            .append_pair("total", &total.to_string())
            .append_pair("isFinal", if is_final { "1" } else { "0" })
            .append_pair("mimeType", mime_type)
            .append_pair("hasAudio", if has_audio { "1" } else { "0" })
            .append_pair("hasCamera", if has_camera { "1" } else { "0" });
        if let Some(duration_ms) = duration_ms {
            query.append_pair("durationMs", &duration_ms.to_string());
        }
        if let Some(width) = width {
            query.append_pair("width", &width.to_string());
        }
        if let Some(height) = height {
            query.append_pair("height", &height.to_string());
        }
        if is_final && locally_transcoded {
            query.append_pair("locallyTranscoded", "1");
        }
        if is_final {
            if let Some(capture_metadata) = capture_metadata {
                query.append_pair("captureMetadata", capture_metadata);
            }
        }
        if let Some(attempt_id) = attempt_id.filter(|value| !value.trim().is_empty()) {
            query.append_pair("attemptId", attempt_id);
        }
        if let Some(upload_generation_id) =
            upload_generation_id.filter(|value| !value.trim().is_empty())
        {
            query.append_pair("uploadGenerationId", upload_generation_id);
        }
    }
    Ok(url.to_string())
}

fn native_capture_metadata_json(
    capture_frame_rate: u32,
    width: Option<u32>,
    height: Option<u32>,
    started_at_ms: Option<i64>,
    start_uncertainty_ms: Option<u64>,
) -> String {
    serde_json::json!({
        "captureMode": if capture_frame_rate == NATIVE_MOTION_CAPTURE_FPS { "motion" } else { "normal" },
        "requestedFrameRate": capture_frame_rate,
        "trackReportedFrameRate": serde_json::Value::Null,
        "observedFrameRate": serde_json::Value::Null,
        "width": width,
        "height": height,
        "startedAtMs": started_at_ms,
        "startUncertaintyMs": start_uncertainty_ms,
        "startClockSource": if started_at_ms.is_some() { serde_json::Value::String("native-recorder-start".into()) } else { serde_json::Value::Null },
    })
    .to_string()
}

fn is_moov_corrupt_error(err: &str) -> bool {
    err.contains("video is missing required metadata") || err.contains("corrupted or incomplete")
}

pub(crate) fn mp4_has_moov(path: &Path) -> Option<bool> {
    use std::io::{ErrorKind, Read, Seek, SeekFrom};
    let mut f = match std::fs::File::open(path) {
        Ok(f) => f,
        Err(e) => {
            eprintln!("[clips-tray] mp4_has_moov: could not open file for moov scan: {e}");
            return None;
        }
    };
    let mut buf = [0u8; 8];
    loop {
        match f.read_exact(&mut buf) {
            Ok(()) => {}
            Err(e) if e.kind() == ErrorKind::UnexpectedEof => {
                return Some(false);
            }
            Err(_) => return None, // Transient read error; don't mark as corrupt.
        }
        let box_size_raw = u32::from_be_bytes([buf[0], buf[1], buf[2], buf[3]]);
        let box_type = &buf[4..8];
        if box_type == b"moov" {
            return Some(true);
        }
        let skip: u64 = match box_size_raw {
            0 => return Some(false), // box extends to EOF — moov not before it
            1 => {
                let mut ext = [0u8; 8];
                match f.read_exact(&mut ext) {
                    Ok(()) => {}
                    Err(e) if e.kind() == ErrorKind::UnexpectedEof => return Some(false),
                    Err(_) => return None,
                }
                let full = u64::from_be_bytes(ext);
                full.saturating_sub(16)
            }
            n if n < 8 => return Some(false),
            n => (n as u64).saturating_sub(8),
        };
        if skip > 0 {
            let offset = match i64::try_from(skip) {
                Ok(v) => v,
                Err(_) => return Some(false),
            };
            if f.seek(SeekFrom::Current(offset)).is_err() {
                return None; // seek I/O error — don't assume corruption
            }
        }
    }
}

pub(crate) fn mp4_has_audio_track(path: &Path) -> Option<bool> {
    use std::io::{ErrorKind, Read, Seek, SeekFrom};
    let mut f = match std::fs::File::open(path) {
        Ok(f) => f,
        Err(e) => {
            eprintln!("[clips-tray] mp4_has_audio_track: could not open file for scan: {e}");
            return None;
        }
    };

    let moov = loop {
        let mut buf = [0u8; 8];
        match f.read_exact(&mut buf) {
            Ok(()) => {}
            Err(e) if e.kind() == ErrorKind::UnexpectedEof => return Some(false),
            Err(_) => return None,
        }
        let box_size_raw = u32::from_be_bytes([buf[0], buf[1], buf[2], buf[3]]);
        let box_type = &buf[4..8];
        let body_size: u64 = match box_size_raw {
            0 => return Some(false), // box extends to EOF — can't be moov and something after it
            1 => {
                let mut ext = [0u8; 8];
                match f.read_exact(&mut ext) {
                    Ok(()) => {}
                    Err(e) if e.kind() == ErrorKind::UnexpectedEof => return Some(false),
                    Err(_) => return None,
                }
                u64::from_be_bytes(ext).saturating_sub(16)
            }
            n if n < 8 => return Some(false),
            n => (n as u64).saturating_sub(8),
        };
        if box_type == b"moov" {
            if body_size > 64 * 1024 * 1024 {
                eprintln!("[clips-tray] mp4_has_audio_track: moov box implausibly large ({body_size} bytes)");
                return None;
            }
            let mut body = vec![0u8; body_size as usize];
            if f.read_exact(&mut body).is_err() {
                return None;
            }
            break body;
        }
        let offset = match i64::try_from(body_size) {
            Ok(v) => v,
            Err(_) => return Some(false),
        };
        if f.seek(SeekFrom::Current(offset)).is_err() {
            return None;
        }
    };

    let mut i = 0usize;
    while i + 8 <= moov.len() {
        let box_type = &moov[i + 4..i + 8];
        if box_type == b"hdlr" && i + 20 <= moov.len() {
            if &moov[i + 16..i + 20] == b"soun" {
                return Some(true);
            }
        }
        i += 1;
    }
    Some(false)
}

#[derive(Clone, Copy, Debug)]
struct AudioSignalProbe {
    mean_volume_db: Option<f64>,
    max_volume_db: Option<f64>,
}

impl AudioSignalProbe {
    fn has_audible_signal(self) -> bool {
        let peak_ok = self
            .max_volume_db
            .map(|value| value.is_finite() && value >= AUDIO_SIGNAL_MIN_MAX_VOLUME_DB)
            .unwrap_or(false);
        let mean_ok = self
            .mean_volume_db
            .map(|value| value.is_finite() && value >= AUDIO_SIGNAL_MIN_MEAN_VOLUME_DB)
            .unwrap_or(true);
        peak_ok && mean_ok
    }

    fn summary(self) -> String {
        fn fmt(value: Option<f64>) -> String {
            match value {
                Some(value) if value.is_finite() => format!("{value:.1} dB"),
                Some(value) if value.is_infinite() && value.is_sign_negative() => "-inf dB".into(),
                Some(_) => "non-finite".into(),
                None => "unknown".into(),
            }
        }
        format!(
            "mean_volume={} max_volume={} mean_floor={:.1} dB peak_floor={:.1} dB",
            fmt(self.mean_volume_db),
            fmt(self.max_volume_db),
            AUDIO_SIGNAL_MIN_MEAN_VOLUME_DB,
            AUDIO_SIGNAL_MIN_MAX_VOLUME_DB
        )
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum PreparedAudioSignalDecision {
    AcceptCandidate,
    UseOriginal,
}

fn decide_prepared_audio_signal(
    candidate: AudioSignalProbe,
    source: Option<AudioSignalProbe>,
) -> PreparedAudioSignalDecision {
    if !candidate.has_audible_signal()
        && source
            .map(AudioSignalProbe::has_audible_signal)
            .unwrap_or(false)
    {
        PreparedAudioSignalDecision::UseOriginal
    } else {
        PreparedAudioSignalDecision::AcceptCandidate
    }
}

fn parse_ffmpeg_volume_db(stderr: &str, label: &str) -> Option<f64> {
    stderr.lines().rev().find_map(|line| {
        let (_, value) = line.split_once(label)?;
        let value = value.trim().strip_suffix(" dB").unwrap_or(value.trim());
        if value == "-inf" {
            Some(f64::NEG_INFINITY)
        } else {
            value.parse::<f64>().ok()
        }
    })
}

fn audio_signal_probe_with_ffmpeg(
    ffmpeg_path: &str,
    source: &Path,
) -> Result<AudioSignalProbe, String> {
    let child = Command::new(ffmpeg_path)
        .arg("-hide_banner")
        .arg("-nostdin")
        .arg("-i")
        .arg(source)
        .arg("-map")
        .arg("0:a:0")
        .arg("-af")
        .arg("volumedetect")
        .arg("-f")
        .arg("null")
        .arg("-")
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("ffmpeg audio probe spawn failed: {e}"))?;
    let stderr = wait_for_child_collect_stderr(
        child,
        FFMPEG_AUDIO_PROBE_TIMEOUT,
        "ffmpeg",
        "checking recording audio",
    )?;
    Ok(AudioSignalProbe {
        mean_volume_db: parse_ffmpeg_volume_db(&stderr, "mean_volume:"),
        max_volume_db: parse_ffmpeg_volume_db(&stderr, "max_volume:"),
    })
}

fn describe_audio_signal_probe(probe: Result<AudioSignalProbe, String>) -> String {
    match probe {
        Ok(probe) => probe.summary(),
        Err(err) => format!("probe failed: {err}"),
    }
}

fn verify_prepared_audio_signal(
    ffmpeg_path: &str,
    candidate: &Path,
    original: &PreparedRecordingFile,
    source_path: &Path,
    label: &str,
) -> Result<Option<PreparedRecordingFile>, String> {
    let candidate_probe = match audio_signal_probe_with_ffmpeg(ffmpeg_path, candidate) {
        Ok(probe) => probe,
        Err(err) => {
            eprintln!(
                "[clips-tray] audio signal probe failed for {label}; accepting candidate: {err}"
            );
            return Ok(None);
        }
    };
    if candidate_probe.has_audible_signal() {
        eprintln!(
            "[clips-tray] audio signal probe ok for {label}: {}",
            candidate_probe.summary()
        );
        return Ok(None);
    }

    let source_probe = audio_signal_probe_with_ffmpeg(ffmpeg_path, source_path);
    let source_signal = source_probe.as_ref().ok().copied();
    let source_summary = describe_audio_signal_probe(source_probe);
    if decide_prepared_audio_signal(candidate_probe, source_signal)
        == PreparedAudioSignalDecision::UseOriginal
    {
        eprintln!(
            "[clips-tray] AUDIO QUIET AFTER PREPARE: {label} is effectively silent ({}) but original has signal ({source_summary}) — uploading original instead",
            candidate_probe.summary()
        );
        return Ok(Some(original.clone()));
    }

    eprintln!(
        "[clips-tray] AUDIO CAPTURE QUIET: prepared {label} has an audio track but no usable signal ({}) and original was not usable either ({source_summary}) — publishing the playable candidate",
        candidate_probe.summary()
    );
    Ok(None)
}

fn prepare_recording_file(
    app: &AppHandle,
    recording_id: &str,
    path: &Path,
    mime_type: &str,
    width: Option<u32>,
    height: Option<u32>,
    duration_ms: Option<u128>,
    has_audio: bool,
    mic_captured_audio: bool,
    system_audio_captured: bool,
    capture_frame_rate: u32,
    audio_premixed: bool,
    audio_cleanup_applied: bool,
    own_storage: bool,
) -> Result<PreparedRecordingFile, String> {
    let downmix_audio = mic_captured_audio && system_audio_captured && !audio_premixed;
    let voice_cleanup_enabled = crate::config::feature_config(app).voice_cleanup_enabled;
    let denoise_audio = mic_captured_audio && !audio_cleanup_applied && voice_cleanup_enabled;
    let mic_pregain = mic_captured_audio
        && !system_audio_captured
        && !audio_cleanup_applied
        && voice_cleanup_enabled;
    let metadata = std::fs::metadata(path).map_err(|e| {
        let diag = describe_recording_path(path);
        eprintln!("[clips-tray] native recording file missing at prepare: {e}; {diag}");
        format!("native recording file missing: {e}")
    })?;
    let source_bytes = metadata.len();
    if source_bytes == 0 {
        eprintln!(
            "[clips-tray] native recording empty at prepare: {}",
            describe_recording_path(path)
        );
        return Err("Native recording produced an empty file.".into());
    }
    if mime_type == "video/mp4" || mime_type == "video/quicktime" {
        if mp4_has_moov(path) == Some(false) {
            eprintln!("[clips-tray] native recording corrupt moov check failed — skipping upload");
            return Err(
                "Recorded file is corrupted or incomplete — the video is missing required \
                 metadata. Please record again."
                    .into(),
            );
        }
    }
    emit_native_upload_progress(
        app,
        recording_id,
        "preparing",
        "Optimizing clip",
        None,
        None,
    );

    let original = PreparedRecordingFile {
        path: path.to_path_buf(),
        mime_type: mime_type.to_string(),
        bytes: source_bytes,
        temporary: false,
        locally_transcoded: false,
    };

    let mut smallest_attempt_bytes: Option<u64> = None;
    let ffmpeg_path = resolve_ffmpeg_path();
    if has_audio {
        if let Some(ffmpeg_path) = ffmpeg_path.as_deref() {
            let raw_summary =
                describe_audio_signal_probe(audio_signal_probe_with_ffmpeg(ffmpeg_path, path));
            eprintln!("[clips-tray] raw recording audio signal before prepare: {raw_summary}");
        }
    }
    if should_preserve_source_timeline(capture_frame_rate)
        || !COMPRESSION_ENABLED
        || source_bytes < TRANSCODE_THRESHOLD_BYTES
    {
        if has_audio {
            if let Some(ffmpeg_path) = ffmpeg_path.as_deref() {
                let normalized_path = normalized_recording_path(path);
                let _ = std::fs::remove_file(&normalized_path);
                match normalize_audio_with_ffmpeg(
                    ffmpeg_path,
                    path,
                    &normalized_path,
                    downmix_audio,
                    denoise_audio,
                    mic_pregain,
                ) {
                    Ok(()) => {
                        let normalized_bytes = std::fs::metadata(&normalized_path)
                            .map_err(|e| format!("normalized recording file missing: {e}"))?
                            .len();
                        if normalized_bytes > 0 && normalized_bytes <= max_upload_bytes() {
                            if mp4_has_audio_track(&normalized_path) == Some(false) {
                                let _ = std::fs::remove_file(&normalized_path);
                                eprintln!(
                                    "[clips-tray] AUDIO LOST: ffmpeg audio normalization dropped the audio track \
                                     (source had audio, normalized output did not) — uploading original instead of \
                                     a silent smaller file"
                                );
                                return Ok(original);
                            }
                            match verify_prepared_audio_signal(
                                ffmpeg_path,
                                &normalized_path,
                                &original,
                                path,
                                "audio-normalized recording",
                            ) {
                                Ok(Some(fallback)) => {
                                    let _ = std::fs::remove_file(&normalized_path);
                                    return Ok(fallback);
                                }
                                Ok(None) => {}
                                Err(err) => {
                                    let _ = std::fs::remove_file(&normalized_path);
                                    return Err(err);
                                }
                            }
                            eprintln!(
                                "[clips-tray] native recording audio optimized with ffmpeg: {} -> {} bytes",
                                source_bytes, normalized_bytes
                            );
                            return Ok(PreparedRecordingFile {
                                path: normalized_path,
                                mime_type: MP4_RECORDING_MIME_TYPE.to_string(),
                                bytes: normalized_bytes,
                                temporary: true,
                                locally_transcoded: false,
                            });
                        }
                        let _ = std::fs::remove_file(&normalized_path);
                        eprintln!(
                            "[clips-tray] audio normalization produced unusable output ({} bytes); uploading original",
                            normalized_bytes
                        );
                    }
                    Err(err) => {
                        let _ = std::fs::remove_file(&normalized_path);
                        eprintln!(
                            "[clips-tray] audio normalization failed; uploading original: {err}"
                        );
                    }
                }
            } else {
                eprintln!("[clips-tray] ffmpeg unavailable; uploading original without audio normalization");
            }
        }
        return Ok(original);
    }

    let max_long_edge = max_long_edge(own_storage);
    let dimensions = transcode_dimensions(width, height, max_long_edge);
    if let Some(ffmpeg_path) = ffmpeg_path.as_deref() {
        emit_native_upload_progress(
            app,
            recording_id,
            "compressing",
            "Optimizing clip",
            None,
            Some(0.0),
        );
        let compressed_path = compressed_recording_path(path);
        let _ = std::fs::remove_file(&compressed_path);
        match transcode_with_ffmpeg(
            ffmpeg_path,
            path,
            &compressed_path,
            dimensions,
            max_long_edge,
            duration_ms,
            has_audio,
            downmix_audio,
            denoise_audio,
            mic_pregain,
        ) {
            Ok(()) => {
                if let Some(prepared) = accept_transcoded_recording(
                    app,
                    recording_id,
                    "ffmpeg",
                    compressed_path,
                    &original,
                    has_audio,
                    Some(ffmpeg_path),
                    &mut smallest_attempt_bytes,
                )? {
                    return Ok(prepared);
                }
            }
            Err(err) => {
                let _ = std::fs::remove_file(&compressed_path);
                eprintln!("[clips-tray] ffmpeg transcode failed: {err}");
            }
        }
    } else {
        eprintln!("[clips-tray] ffmpeg unavailable; falling back to avconvert");
    }

    if std::path::Path::new(AVCONVERT_PATH).exists() {
        let presets = avconvert_presets(source_bytes, max_upload_bytes(), max_long_edge);
        for (index, preset) in presets.iter().enumerate() {
            emit_native_upload_progress(
                app,
                recording_id,
                "compressing",
                "Optimizing clip",
                None,
                Some(index as f32 / presets.len() as f32),
            );
            let compressed_path = compressed_recording_path(path);
            let _ = std::fs::remove_file(&compressed_path);
            match transcode_with_avconvert(path, &compressed_path, preset) {
                Ok(()) => {
                    if let Some(prepared) = accept_transcoded_recording(
                        app,
                        recording_id,
                        "avconvert",
                        compressed_path,
                        &original,
                        has_audio,
                        ffmpeg_path.as_deref(),
                        &mut smallest_attempt_bytes,
                    )? {
                        return Ok(prepared);
                    }
                }
                Err(err) => {
                    let _ = std::fs::remove_file(&compressed_path);
                    eprintln!("[clips-tray] avconvert transcode failed with {preset}: {err}");
                }
            }
        }
    } else {
        eprintln!("[clips-tray] avconvert unavailable");
    }
    if source_bytes > max_upload_bytes() {
        let attempt_detail = smallest_attempt_bytes
            .map(|bytes| format!(", smallest compressed result was {}", format_mb(bytes)))
            .unwrap_or_default();
        return Err(format!(
            "Native recording is too large to upload after automatic compression (source {}, limit is {}{}). Try a shorter recording.",
            format_mb(source_bytes),
            format_mb(max_upload_bytes()),
            attempt_detail
        ));
    }
    eprintln!("[clips-tray] avconvert could not reduce recording; uploading original MOV");
    Ok(original)
}

/// Checks a finished re-encode at `compressed_path` and returns what to upload:
/// the re-encode, or the original when the re-encode lost a usable audio
/// signal. `None` means the re-encode wasn't usable and has been removed.
fn accept_transcoded_recording(
    app: &AppHandle,
    recording_id: &str,
    encoder: &str,
    compressed_path: PathBuf,
    original: &PreparedRecordingFile,
    has_audio: bool,
    ffmpeg_probe_path: Option<&str>,
    smallest_attempt_bytes: &mut Option<u64>,
) -> Result<Option<PreparedRecordingFile>, String> {
    let compressed_bytes = std::fs::metadata(&compressed_path)
        .map_err(|e| format!("compressed recording file missing: {e}"))?
        .len();
    if compressed_bytes == 0 {
        let _ = std::fs::remove_file(&compressed_path);
        eprintln!("[clips-tray] {encoder} produced an empty file");
        return Ok(None);
    }
    if has_audio && mp4_has_audio_track(&compressed_path) == Some(false) {
        let _ = std::fs::remove_file(&compressed_path);
        eprintln!(
            "[clips-tray] AUDIO LOST: {encoder} dropped the audio track (source had audio, \
             compressed output did not) — rejecting it rather than uploading a silent smaller file"
        );
        return Ok(None);
    }
    if has_audio {
        if let Some(ffmpeg_probe_path) = ffmpeg_probe_path {
            let label = format!("{encoder} re-encode");
            match verify_prepared_audio_signal(
                ffmpeg_probe_path,
                &compressed_path,
                original,
                &original.path,
                &label,
            ) {
                Ok(Some(fallback)) => {
                    let _ = std::fs::remove_file(&compressed_path);
                    if fallback.bytes <= max_upload_bytes() {
                        return Ok(Some(fallback));
                    }
                    eprintln!(
                        "[clips-tray] original recording has usable audio but is too large to upload without compression ({}); rejecting silent {label}",
                        format_mb(fallback.bytes)
                    );
                    return Ok(None);
                }
                Ok(None) => {}
                Err(err) => {
                    let _ = std::fs::remove_file(&compressed_path);
                    return Err(err);
                }
            }
        }
    }
    *smallest_attempt_bytes = Some(
        smallest_attempt_bytes
            .map(|smallest| smallest.min(compressed_bytes))
            .unwrap_or(compressed_bytes),
    );
    if !encode_is_worth_uploading(compressed_bytes, original.bytes, max_upload_bytes()) {
        let _ = std::fs::remove_file(&compressed_path);
        eprintln!(
            "[clips-tray] {encoder} re-encode not used: {} from a {} source, upload limit {}",
            format_mb(compressed_bytes),
            format_mb(original.bytes),
            format_mb(max_upload_bytes())
        );
        return Ok(None);
    }
    emit_native_upload_progress(
        app,
        recording_id,
        "compressing",
        "Optimizing clip",
        None,
        Some(1.0),
    );
    eprintln!(
        "[clips-tray] native recording transcoded with {encoder}: {} -> {} bytes",
        original.bytes, compressed_bytes
    );
    Ok(Some(PreparedRecordingFile {
        path: compressed_path,
        mime_type: MP4_RECORDING_MIME_TYPE.to_string(),
        bytes: compressed_bytes,
        temporary: true,
        locally_transcoded: true,
    }))
}

fn compressed_recording_path(path: &Path) -> PathBuf {
    let stem = path
        .file_stem()
        .and_then(|value| value.to_str())
        .filter(|value| !value.is_empty())
        .unwrap_or("recording");
    path.with_file_name(format!("{stem}-compressed.mp4"))
}

fn normalized_recording_path(path: &Path) -> PathBuf {
    let stem = path
        .file_stem()
        .and_then(|value| value.to_str())
        .filter(|value| !value.is_empty())
        .unwrap_or("recording");
    path.with_file_name(format!("{stem}-normalized.mp4"))
}

fn max_upload_bytes() -> u64 {
    std::env::var("CLIPS_MAX_UPLOAD_BYTES")
        .ok()
        .and_then(|raw| raw.trim().parse::<u64>().ok())
        .filter(|&bytes| bytes > 0)
        .unwrap_or(DEFAULT_MAX_UPLOAD_BYTES)
}

/// Where Tauri put the bundled ffmpeg: beside the running executable, which on
/// macOS is `Clips.app/Contents/MacOS/ffmpeg`.
///
/// Resolved from `current_exe` rather than hardcoded so it also works for the
/// `.app` in a DMG, a copy the user dragged elsewhere, and `tauri dev`.
fn bundled_ffmpeg_path() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    ffmpeg_sidecar_in(exe.parent()?)
}

/// The sidecar lookup itself, split out from `current_exe` so it is testable.
/// `is_file`, not `exists`: a directory of that name would pass `exists` and
/// then fail as a permission error deep in the upload path.
fn ffmpeg_sidecar_in(dir: &Path) -> Option<PathBuf> {
    let sidecar = dir.join(FFMPEG_SIDECAR_NAME);
    sidecar.is_file().then_some(sidecar)
}

/// Pick the ffmpeg to run, most specific first.
///
/// `CLIPS_FFMPEG_PATH` wins so a machine can be pointed at its own build. Then
/// the bundled sidecar, which is the version shipped and tested against. A
/// system ffmpeg is only the fallback: relying on it is what made audio
/// normalization silently optional.
pub(crate) fn resolve_ffmpeg_path() -> Option<String> {
    if let Ok(path) = std::env::var("CLIPS_FFMPEG_PATH") {
        let trimmed = path.trim();
        if !trimmed.is_empty() && command_available(trimmed) {
            return Some(trimmed.to_string());
        }
    }
    if let Some(bundled) = bundled_ffmpeg_path() {
        let bundled = bundled.to_string_lossy().to_string();
        if command_available(&bundled) {
            return Some(bundled);
        }
        // Present but not runnable (missing +x, or quarantined/unsigned after a
        // bad build). Say so: the fallback below can mask it as "no ffmpeg".
        eprintln!(
            "[clips-tray] bundled ffmpeg at {bundled} is not executable; falling back to a system ffmpeg"
        );
    }
    FFMPEG_CANDIDATE_PATHS
        .iter()
        .copied()
        .find(|candidate| command_available(candidate))
        .map(str::to_string)
}

fn preferred_h264_encoder(encoders: &str) -> Option<&'static str> {
    let available = |name| {
        encoders
            .lines()
            .any(|line| line.split_whitespace().nth(1) == Some(name))
    };
    if available("libx264") {
        Some("libx264")
    } else if available("h264_videotoolbox") {
        Some("h264_videotoolbox")
    } else {
        None
    }
}

fn ffmpeg_h264_encoder(ffmpeg_path: &str) -> Option<&'static str> {
    let output = Command::new(ffmpeg_path)
        .args(["-hide_banner", "-encoders"])
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let encoders = format!(
        "{}{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
    preferred_h264_encoder(&encoders)
}

fn command_available(command: &str) -> bool {
    Command::new(command)
        .arg("-version")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|status| status.success())
        .unwrap_or(false)
}

fn normalize_audio_with_ffmpeg(
    ffmpeg_path: &str,
    source: &Path,
    output: &Path,
    downmix_audio: bool,
    denoise_audio: bool,
    mic_pregain: bool,
) -> Result<(), String> {
    let audio_bitrate = format!("{NORMALIZED_AUDIO_BITRATE_KBPS}k");
    let mut command = Command::new(ffmpeg_path);
    command
        .arg("-y")
        .arg("-hide_banner")
        .arg("-loglevel")
        .arg("warning")
        .arg("-i")
        .arg(source)
        .arg("-map")
        .arg("0:v:0");

    command.arg("-map").arg("0:a?");

    command
        .arg("-c:v")
        .arg("copy")
        .arg("-c:a")
        .arg("aac")
        .arg("-b:a")
        .arg(audio_bitrate)
        .arg("-af")
        .arg(audio_filter_chain(
            downmix_audio,
            denoise_audio,
            mic_pregain,
        ))
        .arg("-ac")
        .arg("2")
        .arg("-ar")
        .arg(AUDIO_OUTPUT_SAMPLE_RATE.to_string())
        .arg("-movflags")
        .arg("+faststart")
        .arg("-f")
        .arg("mp4")
        .arg(output)
        .stdout(Stdio::null())
        .stderr(Stdio::piped());

    let child = command
        .spawn()
        .map_err(|e| format!("ffmpeg spawn failed: {e}"))?;
    wait_for_transcode_child(child, FFMPEG_TIMEOUT, "ffmpeg")
}

fn transcode_with_ffmpeg(
    ffmpeg_path: &str,
    source: &Path,
    output: &Path,
    dimensions: Option<(u32, u32)>,
    max_long_edge: u32,
    duration_ms: Option<u128>,
    normalize_audio: bool,
    downmix_audio: bool,
    denoise_audio: bool,
    mic_pregain: bool,
) -> Result<(), String> {
    let h264_encoder = ffmpeg_h264_encoder(ffmpeg_path)
        .ok_or_else(|| "ffmpeg requires libx264 or h264_videotoolbox".to_owned())?;
    let mut command = Command::new(ffmpeg_path);
    command
        .arg("-y")
        .arg("-hide_banner")
        .arg("-loglevel")
        .arg("warning")
        .arg("-i")
        .arg(source)
        .arg("-map")
        .arg("0:v:0");

    command.arg("-map").arg("0:a?");

    command
        .arg("-vf")
        .arg(transcode_scale_filter(dimensions, max_long_edge));

    if normalize_audio {
        command.arg("-af").arg(audio_filter_chain(
            downmix_audio,
            denoise_audio,
            mic_pregain,
        ));
    }

    // Sized by the picture. Only a clip too long to fit under the upload limit
    // at that rate gets a lower bitrate, never a smaller picture (see
    // `upload_sizing`).
    let video_rate_kbps =
        transcode_video_rate_kbps(dimensions, duration_ms, max_upload_bytes(), max_long_edge);
    let maxrate = format!("{video_rate_kbps}k");
    let bufsize = format!("{}k", video_rate_kbps * 2);
    let audio_bitrate = format!("{TRANSCODE_AUDIO_BITRATE_KBPS}k");

    command
        .arg("-fpsmax")
        .arg(TRANSCODE_FRAME_RATE_LIMIT.to_string())
        .arg("-c:v")
        .arg(h264_encoder);
    if h264_encoder == "libx264" {
        command
            .arg("-preset")
            .arg("fast")
            .arg("-crf")
            .arg(TRANSCODE_CRF.to_string());
    } else {
        command
            .arg("-allow_sw")
            .arg("1")
            .arg("-b:v")
            .arg(maxrate.clone());
    }
    command
        .arg("-profile:v")
        .arg("main")
        .arg("-level:v")
        .arg(transcode_h264_level(dimensions, max_long_edge))
        .arg("-pix_fmt")
        .arg("yuv420p")
        .arg("-maxrate")
        .arg(maxrate)
        .arg("-bufsize")
        .arg(bufsize)
        .arg("-c:a")
        .arg("aac")
        .arg("-b:a")
        .arg(audio_bitrate)
        .arg("-ac")
        .arg("2")
        .arg("-ar")
        .arg(AUDIO_OUTPUT_SAMPLE_RATE.to_string())
        .arg("-movflags")
        .arg("+faststart")
        .arg("-f")
        .arg("mp4")
        .arg(output)
        .stdout(Stdio::null())
        .stderr(Stdio::piped());

    let child = command
        .spawn()
        .map_err(|e| format!("ffmpeg spawn failed: {e}"))?;
    wait_for_transcode_child(child, FFMPEG_TIMEOUT, "ffmpeg")
}

fn transcode_with_avconvert(source: &Path, output: &Path, preset: &str) -> Result<(), String> {
    let child = Command::new(AVCONVERT_PATH)
        .arg("--source")
        .arg(source)
        .arg("--preset")
        .arg(preset)
        .arg("--output")
        .arg(output)
        .arg("--replace")
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("avconvert spawn failed: {e}"))?;

    wait_for_transcode_child(child, AVCONVERT_TIMEOUT, "avconvert")
}

fn wait_for_transcode_child(
    child: Child,
    timeout: Duration,
    tool_name: &str,
) -> Result<(), String> {
    wait_for_child_collect_stderr(child, timeout, tool_name, "compressing recording").map(|_| ())
}

fn wait_for_child_collect_stderr(
    mut child: Child,
    timeout: Duration,
    tool_name: &str,
    action: &str,
) -> Result<String, String> {
    let deadline = Instant::now() + timeout;
    loop {
        if let Some(status) = child
            .try_wait()
            .map_err(|e| format!("{tool_name} wait failed: {e}"))?
        {
            let mut stderr = String::new();
            if let Some(mut pipe) = child.stderr.take() {
                let _ = pipe.read_to_string(&mut stderr);
            }
            let tail = stderr
                .lines()
                .rev()
                .take(8)
                .collect::<Vec<_>>()
                .into_iter()
                .rev()
                .collect::<Vec<_>>()
                .join("\n");
            return if status.success() {
                Ok(stderr)
            } else {
                Err(format!("{tool_name} exited with {status}: {}", tail.trim()))
            };
        }
        if Instant::now() >= deadline {
            let _ = child.kill();
            let _ = child.wait();
            return Err(format!("{tool_name} timed out while {action}"));
        }
        std::thread::sleep(Duration::from_millis(250));
    }
}

fn validate_recording_segment_file(path: &Path) -> Result<(), String> {
    match std::fs::metadata(path) {
        Ok(meta) if meta.len() > 0 => {}
        Ok(_) => return Err(format!("recording segment is empty: {}", path.display())),
        Err(err) => {
            return Err(format!(
                "recording segment is missing or unreadable: {} ({err})",
                path.display()
            ));
        }
    }
    if mp4_has_moov(path) == Some(false) {
        return Err(format!(
            "recording segment is missing playback metadata: {}",
            path.display()
        ));
    }
    Ok(())
}

#[cfg(target_os = "macos")]
pub(crate) fn compose_mp4_slices(slices: &[NativeMediaSlice], output: &Path) -> Result<(), String> {
    compose_mp4_slices_impl(slices, output, false)
}

#[cfg(target_os = "macos")]
pub(crate) fn materialize_mp4_slices_exact(
    slices: &[NativeMediaSlice],
    output: &Path,
    audio: NativeAudioSelection,
) -> Result<(), String> {
    let temporary = output.with_extension("bounded-compose.mp4");
    let _ = std::fs::remove_file(&temporary);
    compose_mp4_slices(slices, &temporary)?;
    let ffmpeg = resolve_ffmpeg_path().ok_or_else(|| {
        "exact bounded materialization requires ffmpeg; passthrough composition is not private enough for this range".to_string()
    })?;
    let h264_encoder = ffmpeg_h264_encoder(&ffmpeg).ok_or_else(|| {
        "exact bounded materialization requires libx264 or h264_videotoolbox".to_owned()
    })?;
    let mut command = Command::new(ffmpeg);
    command
        .arg("-y")
        .arg("-i")
        .arg(&temporary)
        .arg("-map")
        .arg("0:v:0?")
        .arg("-c:v")
        .arg(h264_encoder);
    if h264_encoder == "libx264" {
        // Exact Rewind exports must be freshly encoded to guarantee that no
        // pre-boundary keyframe survives, but the default x264 preset makes
        // Stop look hung for roughly the full duration of the Clip.
        command.arg("-preset").arg("ultrafast");
    } else {
        command.args(["-allow_sw", "1", "-b:v", "8M"]);
    }
    match audio {
        NativeAudioSelection::None => {
            command.arg("-an");
        }
        NativeAudioSelection::System => {
            command.args(["-map", "0:a:0", "-c:a", "aac"]);
        }
        NativeAudioSelection::Microphone => {
            command.args(["-map", "0:a:1", "-c:a", "aac"]);
        }
        NativeAudioSelection::MixBoth => {
            command.args([
                "-filter_complex",
                "[0:a:0][0:a:1]amix=inputs=2:normalize=0[a]",
                "-map",
                "[a]",
                "-c:a",
                "aac",
            ]);
        }
    }
    let child = command
        .arg("-movflags")
        .arg("+faststart")
        .arg(output)
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("exact bounded ffmpeg spawn failed: {e}"))?;
    let result = wait_for_transcode_child(
        child,
        FFMPEG_TIMEOUT,
        "ffmpeg exact bounded materialization",
    );
    let _ = std::fs::remove_file(&temporary);
    result
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn materialize_mp4_slices_exact(
    _slices: &[NativeMediaSlice],
    _output: &Path,
    _audio: NativeAudioSelection,
) -> Result<(), String> {
    Err("exact bounded Rewind materialization is available only on macOS".into())
}

#[cfg(test)]
mod h264_encoder_tests {
    use super::preferred_h264_encoder;

    #[test]
    fn prefers_libx264_when_available() {
        assert_eq!(
            preferred_h264_encoder(
                " V..... h264_videotoolbox VideoToolbox H.264 Encoder\n V..... libx264 libx264 H.264 / AVC / MPEG-4 AVC / MPEG-4 part 10"
            ),
            Some("libx264")
        );
    }

    #[test]
    fn uses_videotoolbox_when_libx264_is_unavailable() {
        assert_eq!(
            preferred_h264_encoder(" V..... h264_videotoolbox VideoToolbox H.264 Encoder"),
            Some("h264_videotoolbox")
        );
    }

    #[test]
    fn rejects_encoders_that_only_contain_a_supported_name() {
        assert_eq!(
            preferred_h264_encoder(" V..... not_libx264_but_similar Encoder"),
            None
        );
    }
}

#[cfg(target_os = "macos")]
fn concat_mp4_segments(segments: &[PathBuf], output: &Path) -> Result<(), String> {
    let slices = segments
        .iter()
        .cloned()
        .map(|path| NativeMediaSlice {
            path,
            system_audio_path: None,
            microphone_path: None,
            start_ms: 0,
            end_ms: u64::MAX,
        })
        .collect::<Vec<_>>();
    compose_mp4_slices_impl(&slices, output, true)
}

#[cfg(target_os = "macos")]
struct PreparedSliceFiles(Vec<PathBuf>);

#[cfg(target_os = "macos")]
impl Drop for PreparedSliceFiles {
    fn drop(&mut self) {
        for path in &self.0 {
            let _ = std::fs::remove_file(path);
        }
    }
}

#[cfg(target_os = "macos")]
fn prepare_audio_sidecar_slices(
    slices: &[NativeMediaSlice],
    output: &Path,
) -> Result<(Vec<NativeMediaSlice>, PreparedSliceFiles), String> {
    let ffmpeg = resolve_ffmpeg_path()
        .ok_or_else(|| "Rewind audio materialization requires ffmpeg".to_string())?;
    prepare_audio_sidecar_slices_with_ffmpeg(slices, output, &ffmpeg)
}

#[cfg(target_os = "macos")]
fn prepare_audio_sidecar_slices_with_ffmpeg(
    slices: &[NativeMediaSlice],
    output: &Path,
    ffmpeg: &str,
) -> Result<(Vec<NativeMediaSlice>, PreparedSliceFiles), String> {
    let has_sidecar_audio = slices
        .iter()
        .any(|slice| slice.system_audio_path.is_some() || slice.microphone_path.is_some());
    let mut prepared = Vec::with_capacity(slices.len());
    let mut temporary_files = PreparedSliceFiles(Vec::new());
    for (index, slice) in slices.iter().enumerate() {
        let system = slice.system_audio_path.as_deref();
        let microphone = slice.microphone_path.as_deref();
        if system.is_none() && microphone.is_none() && !has_sidecar_audio {
            prepared.push(slice.clone());
            continue;
        }
        for path in
            std::iter::once(slice.path.as_path()).chain([system, microphone].into_iter().flatten())
        {
            if !path.exists() {
                return Err(format!(
                    "Rewind media unit is incomplete: {}",
                    path.display()
                ));
            }
        }
        let muxed = output.with_extension(format!("sidecar-{index}.mp4"));
        let _ = std::fs::remove_file(&muxed);
        temporary_files.0.push(muxed.clone());
        let mut command = Command::new(&ffmpeg);
        command
            .args(["-y", "-v", "error", "-nostdin", "-i"])
            .arg(&slice.path);
        for sidecar in [system, microphone] {
            if let Some(path) = sidecar {
                command.arg("-i").arg(path);
            } else {
                command.args([
                    "-f",
                    "lavfi",
                    "-i",
                    "anullsrc=channel_layout=stereo:sample_rate=48000",
                ]);
            }
        }
        let child = command
            .args([
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-map",
                "2:a:0",
                "-c:v",
                "copy",
                "-c:a",
                "aac",
                "-af",
                "apad",
                "-shortest",
                "-movflags",
                "+faststart",
            ])
            .arg(&muxed)
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|error| format!("Rewind sidecar mux spawn failed: {error}"))?;
        wait_for_transcode_child(child, FFMPEG_TIMEOUT, "Rewind sidecar mux")?;
        let mut prepared_slice = slice.clone();
        prepared_slice.path = muxed.clone();
        prepared_slice.system_audio_path = None;
        prepared_slice.microphone_path = None;
        prepared.push(prepared_slice);
    }
    Ok((prepared, temporary_files))
}

#[cfg(all(test, target_os = "macos"))]
mod audio_sidecar_materialization_tests {
    use super::*;
    use std::os::unix::fs::PermissionsExt;
    use std::sync::atomic::{AtomicU64, Ordering};

    static NEXT_TEMP_DIRECTORY_ID: AtomicU64 = AtomicU64::new(0);

    struct TempDirectory(PathBuf);

    impl TempDirectory {
        fn new() -> Self {
            let path = std::env::temp_dir().join(format!(
                "clips-audio-sidecar-test-{}-{}-{}",
                std::process::id(),
                Utc::now().timestamp_nanos_opt().unwrap_or_default(),
                NEXT_TEMP_DIRECTORY_ID.fetch_add(1, Ordering::Relaxed),
            ));
            std::fs::create_dir(&path).unwrap();
            Self(path)
        }
    }

    impl Drop for TempDirectory {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn create_test_video(ffmpeg: &str, path: &Path) {
        let status = Command::new(ffmpeg)
            .args([
                "-y",
                "-v",
                "error",
                "-f",
                "lavfi",
                "-i",
                "color=c=black:s=64x64:r=30",
                "-t",
                "1",
                "-an",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
            ])
            .arg(path)
            .status()
            .unwrap();
        assert!(status.success(), "could not create test video");
    }

    fn create_test_audio(ffmpeg: &str, path: &Path) {
        let status = Command::new(ffmpeg)
            .args([
                "-y",
                "-v",
                "error",
                "-f",
                "lavfi",
                "-i",
                "sine=frequency=880:sample_rate=48000",
                "-t",
                "1",
                "-c:a",
                "pcm_s16le",
            ])
            .arg(path)
            .status()
            .unwrap();
        assert!(status.success(), "could not create test audio");
    }

    fn probe_audio_track(ffmpeg: &str, path: &Path, index: usize) -> AudioSignalProbe {
        let child = Command::new(ffmpeg)
            .args(["-hide_banner", "-nostdin", "-i"])
            .arg(path)
            .args(["-map"])
            .arg(format!("0:a:{index}"))
            .args(["-af", "volumedetect", "-f", "null", "-"])
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let stderr = wait_for_child_collect_stderr(
            child,
            FFMPEG_AUDIO_PROBE_TIMEOUT,
            "ffmpeg",
            "checking sidecar audio track",
        )
        .unwrap();
        AudioSignalProbe {
            mean_volume_db: parse_ffmpeg_volume_db(&stderr, "mean_volume:"),
            max_volume_db: parse_ffmpeg_volume_db(&stderr, "max_volume:"),
        }
    }

    #[test]
    fn materializes_each_available_audio_track_in_its_expected_slot() {
        let ffmpeg = resolve_ffmpeg_path().expect("ffmpeg is required for this test");
        let directory = TempDirectory::new();
        let video = directory.0.join("video.mp4");
        let audio = directory.0.join("audio.wav");
        create_test_video(&ffmpeg, &video);
        create_test_audio(&ffmpeg, &audio);

        for (name, expected_stream, system_audio_path, microphone_path) in [
            ("system", 0, Some(audio.clone()), None),
            ("microphone", 1, None, Some(audio.clone())),
        ] {
            let output = directory.0.join(format!("{name}-prepared.mp4"));
            let slice = NativeMediaSlice {
                path: video.clone(),
                system_audio_path,
                microphone_path,
                start_ms: 0,
                end_ms: 1_000,
            };

            let (prepared, _temporary_files) =
                prepare_audio_sidecar_slices(&[slice], &output).unwrap();

            assert_eq!(prepared.len(), 1);
            assert_eq!(mp4_has_audio_track(&prepared[0].path), Some(true));
            let signal = probe_audio_track(&ffmpeg, &prepared[0].path, expected_stream);
            assert!(
                signal.mean_volume_db.is_some_and(|mean| mean > -60.0),
                "{name} selection did not retain the available audio: {signal:?}"
            );
            let placeholder = probe_audio_track(&ffmpeg, &prepared[0].path, 1 - expected_stream);
            assert!(
                placeholder.mean_volume_db.is_some_and(|mean| mean <= -60.0),
                "{name} selection did not leave silence in the other slot: {placeholder:?}"
            );
        }
    }

    #[test]
    fn removes_partial_sidecar_output_when_mux_fails() {
        let directory = TempDirectory::new();
        let video = directory.0.join("video.mp4");
        let audio = directory.0.join("audio.wav");
        let output = directory.0.join("prepared.mp4");
        let muxed = output.with_extension("sidecar-0.mp4");
        let ffmpeg = directory.0.join("partial-ffmpeg");
        std::fs::write(&video, b"video input").unwrap();
        std::fs::write(&audio, b"audio input").unwrap();
        std::fs::write(
            &ffmpeg,
            "#!/bin/sh\nfor output do :; done\nprintf partial > \"$output\"\nexit 1\n",
        )
        .unwrap();
        let mut permissions = std::fs::metadata(&ffmpeg).unwrap().permissions();
        permissions.set_mode(0o755);
        std::fs::set_permissions(&ffmpeg, permissions).unwrap();
        let slice = NativeMediaSlice {
            path: video,
            system_audio_path: Some(audio),
            microphone_path: None,
            start_ms: 0,
            end_ms: 1_000,
        };

        let error =
            prepare_audio_sidecar_slices_with_ffmpeg(&[slice], &output, ffmpeg.to_str().unwrap())
                .err()
                .expect("failed FFmpeg mux should return an error");

        assert!(error.contains("Rewind sidecar mux"));
        assert!(!muxed.exists(), "failed mux left its output behind");
    }

    #[test]
    fn removes_completed_sidecars_when_a_later_slice_is_incomplete() {
        let ffmpeg = resolve_ffmpeg_path().expect("ffmpeg is required for this test");
        let directory = TempDirectory::new();
        let video = directory.0.join("video.mp4");
        let audio = directory.0.join("audio.wav");
        let missing_video = directory.0.join("missing-video.mp4");
        let output = directory.0.join("prepared.mp4");
        let first_muxed = output.with_extension("sidecar-0.mp4");
        create_test_video(&ffmpeg, &video);
        create_test_audio(&ffmpeg, &audio);
        let slices = [
            NativeMediaSlice {
                path: video,
                system_audio_path: Some(audio),
                microphone_path: None,
                start_ms: 0,
                end_ms: 1_000,
            },
            NativeMediaSlice {
                path: missing_video.clone(),
                system_audio_path: None,
                microphone_path: None,
                start_ms: 0,
                end_ms: 1_000,
            },
        ];

        let error = prepare_audio_sidecar_slices(&slices, &output)
            .err()
            .expect("missing video should fail sidecar preparation");

        assert!(error.contains(&missing_video.display().to_string()));
        assert!(
            !first_muxed.exists(),
            "a completed sidecar was left behind after a later slice failed"
        );
    }

    #[test]
    fn normalizes_silent_slices_when_other_slices_have_audio() {
        let ffmpeg = resolve_ffmpeg_path().expect("ffmpeg is required for this test");
        let directory = TempDirectory::new();
        let video = directory.0.join("video.mp4");
        let audio = directory.0.join("audio.wav");
        create_test_video(&ffmpeg, &video);
        create_test_audio(&ffmpeg, &audio);

        let silent_output = directory.0.join("silent-prepared.mp4");
        let slices = [
            NativeMediaSlice {
                path: video.clone(),
                system_audio_path: None,
                microphone_path: None,
                start_ms: 0,
                end_ms: 1_000,
            },
            NativeMediaSlice {
                path: video,
                system_audio_path: Some(audio),
                microphone_path: None,
                start_ms: 0,
                end_ms: 1_000,
            },
        ];

        let (prepared, _temporary_files) =
            prepare_audio_sidecar_slices(&slices, &silent_output).unwrap();

        assert_eq!(prepared.len(), 2);
        for track in 0..2 {
            let signal = probe_audio_track(&ffmpeg, &prepared[0].path, track);
            assert!(
                signal.mean_volume_db.is_some_and(|mean| mean <= -60.0),
                "silent slice track {track} contains signal: {signal:?}"
            );
        }
        let system = probe_audio_track(&ffmpeg, &prepared[1].path, 0);
        assert!(
            system.mean_volume_db.is_some_and(|mean| mean > -60.0),
            "audio-bearing slice lost its system audio: {system:?}"
        );
        let microphone = probe_audio_track(&ffmpeg, &prepared[1].path, 1);
        assert!(
            microphone.mean_volume_db.is_some_and(|mean| mean <= -60.0),
            "audio-bearing slice has signal in the microphone slot: {microphone:?}"
        );
    }

    #[test]
    fn composes_silent_and_audio_bearing_slices_with_avfoundation() {
        let ffmpeg = resolve_ffmpeg_path().expect("ffmpeg is required for this test");
        let directory = TempDirectory::new();
        let video = directory.0.join("video.mp4");
        let audio = directory.0.join("audio.wav");
        let output = directory.0.join("composed.mp4");
        create_test_video(&ffmpeg, &video);
        create_test_audio(&ffmpeg, &audio);

        let slices = [
            NativeMediaSlice {
                path: video.clone(),
                system_audio_path: None,
                microphone_path: None,
                start_ms: 0,
                end_ms: 1_000,
            },
            NativeMediaSlice {
                path: video,
                system_audio_path: Some(audio),
                microphone_path: None,
                start_ms: 0,
                end_ms: 1_000,
            },
        ];

        compose_mp4_slices(&slices, &output)
            .expect("AVFoundation should compose silent and audio-bearing slices");
        validate_recording_segment_file(&output).unwrap();

        let system = probe_audio_track(&ffmpeg, &output, 0);
        assert!(
            system.mean_volume_db.is_some_and(|mean| mean > -60.0),
            "composition lost available system audio: {system:?}"
        );
        let microphone = probe_audio_track(&ffmpeg, &output, 1);
        assert!(
            microphone.mean_volume_db.is_some_and(|mean| mean <= -60.0),
            "composition added signal to the microphone slot: {microphone:?}"
        );
    }
}

const MAX_PREPARED_SLICE_DURATION_DRIFT_MS: u64 = 1_000;

fn bounded_slice_range_ms(
    start_ms: u64,
    end_ms: u64,
    asset_duration_ms: u64,
) -> Result<(u64, u64), String> {
    if start_ms >= end_ms || start_ms >= asset_duration_ms {
        return Err("media slice range is invalid or exceeds source".to_string());
    }
    if end_ms <= asset_duration_ms {
        return Ok((start_ms, end_ms));
    }
    let drift_ms = end_ms.saturating_sub(asset_duration_ms);
    if drift_ms > MAX_PREPARED_SLICE_DURATION_DRIFT_MS {
        return Err("media slice range is invalid or exceeds source".to_string());
    }
    Ok((start_ms, asset_duration_ms))
}

#[cfg(target_os = "macos")]
fn compose_mp4_slices_impl(
    slices: &[NativeMediaSlice],
    output: &Path,
    allow_full_source_wrapper: bool,
) -> Result<(), String> {
    use std::ffi::CString;
    use std::sync::mpsc;
    use std::time::Duration as StdDuration;

    use block2::RcBlock;
    use objc2::encode::{Encode, Encoding, RefEncode};
    use objc2::rc::Retained;
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2::{class, msg_send};

    #[repr(C)]
    #[derive(Copy, Clone)]
    struct CMTime {
        value: i64,
        timescale: i32,
        flags: u32,
        epoch: i64,
    }

    unsafe impl RefEncode for CMTime {
        const ENCODING_REF: Encoding = Encoding::Pointer(&Self::ENCODING);
    }
    unsafe impl Encode for CMTime {
        const ENCODING: Encoding = Encoding::Struct(
            "CMTime",
            &[i64::ENCODING, i32::ENCODING, u32::ENCODING, i64::ENCODING],
        );
    }

    #[repr(C)]
    #[derive(Copy, Clone)]
    struct CMTimeRange {
        start: CMTime,
        duration: CMTime,
    }

    unsafe impl RefEncode for CMTimeRange {
        const ENCODING_REF: Encoding = Encoding::Pointer(&Self::ENCODING);
    }
    unsafe impl Encode for CMTimeRange {
        const ENCODING: Encoding =
            Encoding::Struct("CMTimeRange", &[CMTime::ENCODING, CMTime::ENCODING]);
    }

    const CM_TIME_ZERO: CMTime = CMTime {
        value: 0,
        timescale: 1,
        flags: 1,
        epoch: 0,
    };
    const KCM_PERSISTENT_TRACK_ID_INVALID: i32 = 0;

    fn class_named(name: &str) -> Option<&'static AnyClass> {
        let bytes = CString::new(name).ok()?;
        AnyClass::get(&bytes)
    }

    #[link(name = "AVFoundation", kind = "framework")]
    extern "C" {
        static AVMediaTypeVideo: *const AnyObject;
        static AVMediaTypeAudio: *const AnyObject;
        static AVFileTypeMPEG4: *const AnyObject;
        static AVAssetExportPresetPassthrough: *const AnyObject;
    }

    unsafe fn ns_string_from(s: &str) -> Option<Retained<AnyObject>> {
        let cls = class!(NSString);
        let cstr = CString::new(s).ok()?;
        let allocated: *mut AnyObject = msg_send![cls, alloc];
        if allocated.is_null() {
            return None;
        }
        let inited: *mut AnyObject = msg_send![allocated, initWithUTF8String: cstr.as_ptr()];
        if inited.is_null() {
            return None;
        }
        Retained::from_raw(inited)
    }

    unsafe fn file_url(path: &Path) -> Option<Retained<AnyObject>> {
        let path_str = path.to_str()?;
        let nsstr = ns_string_from(path_str)?;
        let cls = class!(NSURL);
        let url: *mut AnyObject = msg_send![cls, fileURLWithPath: &*nsstr];
        if url.is_null() {
            return None;
        }
        Retained::retain(url)
    }

    unsafe fn first_track(
        asset: &AnyObject,
        media_type: *const AnyObject,
    ) -> Option<*mut AnyObject> {
        let tracks: *mut AnyObject = msg_send![asset, tracksWithMediaType: media_type];
        if tracks.is_null() {
            return None;
        }
        let count: usize = msg_send![tracks, count];
        if count == 0 {
            return None;
        }
        let track: *mut AnyObject = msg_send![tracks, objectAtIndex: 0usize];
        if track.is_null() {
            None
        } else {
            Some(track)
        }
    }

    unsafe fn track_at(
        asset: &AnyObject,
        media_type: *const AnyObject,
        index: usize,
    ) -> Option<*mut AnyObject> {
        let tracks: *mut AnyObject = msg_send![asset, tracksWithMediaType: media_type];
        if tracks.is_null() {
            return None;
        }
        let count: usize = msg_send![tracks, count];
        if index >= count {
            return None;
        }
        let track: *mut AnyObject = msg_send![tracks, objectAtIndex: index];
        (!track.is_null()).then_some(track)
    }

    unsafe fn cmtime_add(a: CMTime, b: CMTime) -> CMTime {
        #[link(name = "CoreMedia", kind = "framework")]
        extern "C" {
            fn CMTimeAdd(a: CMTime, b: CMTime) -> CMTime;
        }
        CMTimeAdd(a, b)
    }

    if slices.is_empty() {
        return Err("compose called with no media slices".into());
    }

    let (slices, _prepared_slice_files) = prepare_audio_sidecar_slices(slices, output)?;

    unsafe {
        let composition_cls = class_named("AVMutableComposition")
            .ok_or_else(|| "AVMutableComposition missing".to_string())?;
        let composition: *mut AnyObject = msg_send![composition_cls, composition];
        if composition.is_null() {
            return Err("AVMutableComposition allocation failed".into());
        }
        let composition = Retained::<AnyObject>::retain(composition)
            .ok_or_else(|| "AVMutableComposition retain failed".to_string())?;

        let video_track: *mut AnyObject = msg_send![
            &*composition,
            addMutableTrackWithMediaType: AVMediaTypeVideo,
            preferredTrackID: KCM_PERSISTENT_TRACK_ID_INVALID
        ];
        let audio_track: *mut AnyObject = msg_send![
            &*composition,
            addMutableTrackWithMediaType: AVMediaTypeAudio,
            preferredTrackID: KCM_PERSISTENT_TRACK_ID_INVALID
        ];
        let audio_track_2: *mut AnyObject = msg_send![
            &*composition,
            addMutableTrackWithMediaType: AVMediaTypeAudio,
            preferredTrackID: KCM_PERSISTENT_TRACK_ID_INVALID
        ];
        if video_track.is_null() && audio_track.is_null() {
            return Err("composition has no tracks to write into".into());
        }

        let mut cursor = CM_TIME_ZERO;
        let asset_cls =
            class_named("AVURLAsset").ok_or_else(|| "AVURLAsset missing".to_string())?;
        let mut appended_any = false;
        let mut expected_track_shape: Option<(bool, bool, bool)> = None;

        for slice in &slices {
            let path = &slice.path;
            validate_recording_segment_file(path)?;
            let url = file_url(path)
                .ok_or_else(|| format!("could not build NSURL for {}", path.display()))?;
            let asset_raw: *mut AnyObject = msg_send![asset_cls, URLAssetWithURL: &*url, options: std::ptr::null::<AnyObject>()];
            if asset_raw.is_null() {
                return Err(format!(
                    "AVURLAsset URLAssetWithURL returned nil for {}",
                    path.display()
                ));
            }
            let asset = Retained::<AnyObject>::retain(asset_raw)
                .ok_or_else(|| format!("could not retain AVURLAsset for {}", path.display()))?;
            let duration: CMTime = msg_send![&*asset, duration];
            if duration.flags & 1 == 0 || duration.timescale == 0 || duration.value <= 0 {
                return Err(format!(
                    "recording segment has invalid duration: {}",
                    path.display()
                ));
            }
            let range = if allow_full_source_wrapper && slice.end_ms == u64::MAX {
                CMTimeRange {
                    start: CM_TIME_ZERO,
                    duration,
                }
            } else {
                let asset_duration_ms = (duration.value as i128)
                    .saturating_mul(1000)
                    .checked_div(duration.timescale as i128)
                    .unwrap_or(0)
                    .max(0) as u64;
                let (start_ms, end_ms) =
                    bounded_slice_range_ms(slice.start_ms, slice.end_ms, asset_duration_ms)
                        .map_err(|message| {
                            format!(
                                "{message}: {} (requested={}..{}ms source={}ms)",
                                path.display(),
                                slice.start_ms,
                                slice.end_ms,
                                asset_duration_ms
                            )
                        })?;
                CMTimeRange {
                    start: CMTime {
                        value: start_ms as i64,
                        timescale: 1000,
                        flags: 1,
                        epoch: 0,
                    },
                    duration: CMTime {
                        value: end_ms.saturating_sub(start_ms) as i64,
                        timescale: 1000,
                        flags: 1,
                        epoch: 0,
                    },
                }
            };

            let seg_video = first_track(&*asset, AVMediaTypeVideo);
            let seg_audio = first_track(&*asset, AVMediaTypeAudio);
            let seg_audio_2 = track_at(&*asset, AVMediaTypeAudio, 1);
            let shape = (
                seg_video.is_some(),
                seg_audio.is_some(),
                seg_audio_2.is_some(),
            );
            if shape == (false, false, false) {
                return Err(format!(
                    "media slice has no compatible tracks: {}",
                    path.display()
                ));
            }
            if let Some(expected) = expected_track_shape {
                if shape != expected {
                    return Err(format!(
                        "media slices have incompatible audio/video tracks: {}",
                        path.display()
                    ));
                }
            } else {
                expected_track_shape = Some(shape);
            }

            if !video_track.is_null() {
                if let Some(seg_video) = seg_video {
                    let mut err_ptr: *mut AnyObject = std::ptr::null_mut();
                    let ok: bool = msg_send![
                        video_track,
                        insertTimeRange: range,
                        ofTrack: seg_video,
                        atTime: cursor,
                        error: &mut err_ptr
                    ];
                    if !ok {
                        return Err(format!(
                            "AVMutableCompositionTrack insertTimeRange (video) failed for {}",
                            path.display()
                        ));
                    }
                }
            }
            if !audio_track.is_null() {
                if let Some(seg_audio) = seg_audio {
                    let mut err_ptr: *mut AnyObject = std::ptr::null_mut();
                    let ok: bool = msg_send![
                        audio_track,
                        insertTimeRange: range,
                        ofTrack: seg_audio,
                        atTime: cursor,
                        error: &mut err_ptr
                    ];
                    if !ok {
                        return Err(format!(
                            "AVMutableCompositionTrack insertTimeRange (audio) failed for {}",
                            path.display()
                        ));
                    }
                }
            }
            if !audio_track_2.is_null() {
                if let Some(seg_audio) = seg_audio_2 {
                    let mut err_ptr: *mut AnyObject = std::ptr::null_mut();
                    let ok: bool = msg_send![audio_track_2, insertTimeRange: range, ofTrack: seg_audio, atTime: cursor, error: &mut err_ptr];
                    if !ok {
                        return Err(format!("AVMutableCompositionTrack insertTimeRange (second audio) failed for {}", path.display()));
                    }
                }
            }
            cursor = cmtime_add(cursor, range.duration);
            appended_any = true;
        }

        if !appended_any {
            return Err("no usable segments to concatenate".into());
        }

        let export_cls = class_named("AVAssetExportSession")
            .ok_or_else(|| "AVAssetExportSession missing".to_string())?;
        let allocated: *mut AnyObject = msg_send![export_cls, alloc];
        let export_raw: *mut AnyObject = msg_send![
            allocated,
            initWithAsset: &*composition,
            presetName: AVAssetExportPresetPassthrough
        ];
        if export_raw.is_null() {
            return Err("AVAssetExportSession init failed (passthrough preset)".into());
        }
        let export = Retained::<AnyObject>::from_raw(export_raw)
            .ok_or_else(|| "AVAssetExportSession retain failed".to_string())?;

        let out_url = file_url(output)
            .ok_or_else(|| format!("could not build NSURL for output {}", output.display()))?;
        let _: () = msg_send![&*export, setOutputURL: &*out_url];
        let _: () = msg_send![&*export, setOutputFileType: AVFileTypeMPEG4];
        let _: () = msg_send![&*export, setShouldOptimizeForNetworkUse: true];

        let (tx, rx) = mpsc::sync_channel::<()>(1);
        let block = RcBlock::new(move || {
            let _ = tx.send(());
        });
        let _: () = msg_send![&*export, exportAsynchronouslyWithCompletionHandler: &*block];

        if rx.recv_timeout(StdDuration::from_secs(600)).is_err() {
            return Err("AVAssetExportSession concat timed out".into());
        }

        let status: i64 = msg_send![&*export, status];
        if status != 3 {
            let err_obj: *mut AnyObject = msg_send![&*export, error];
            let mut detail = format!("status={status}");
            if !err_obj.is_null() {
                let desc_obj: *mut AnyObject = msg_send![err_obj, localizedDescription];
                if !desc_obj.is_null() {
                    let utf8: *const i8 = msg_send![desc_obj, UTF8String];
                    if !utf8.is_null() {
                        let cstr = std::ffi::CStr::from_ptr(utf8);
                        detail = format!("{detail}: {}", cstr.to_string_lossy());
                    }
                }
            }
            return Err(format!("AVAssetExportSession concat failed ({detail})"));
        }
    }

    Ok(())
}

#[cfg(test)]
mod native_media_slice_tests {
    use super::*;

    fn slice(path: &str, start_ms: u64, end_ms: u64) -> NativeMediaSlice {
        NativeMediaSlice {
            path: PathBuf::from(path),
            system_audio_path: None,
            microphone_path: None,
            start_ms,
            end_ms,
        }
    }

    #[test]
    fn plans_adjacent_exact_ranges_and_duration() {
        let plan = plan_native_media_slices(
            &[slice("one.mp4", 0, 125), slice("two.mp4", 125, 300)],
            &[125, 300],
        )
        .unwrap();
        assert_eq!(
            plan.iter()
                .map(|slice| slice.end_ms - slice.start_ms)
                .sum::<u64>(),
            300
        );
    }

    #[test]
    fn clamps_only_small_trailing_mux_duration_drift() {
        assert_eq!(bounded_slice_range_ms(100, 900, 900).unwrap(), (100, 900));
        assert_eq!(bounded_slice_range_ms(100, 900, 867).unwrap(), (100, 867));
        assert_eq!(
            bounded_slice_range_ms(100, 1_172, 1_000).unwrap(),
            (100, 1_000)
        );
        assert!(bounded_slice_range_ms(100, 1_200, 199).is_err());
        assert!(bounded_slice_range_ms(900, 950, 900).is_err());
    }

    #[test]
    fn rejects_gap_overlap_missing_and_out_of_bounds_ranges() {
        assert!(plan_native_media_slices(
            &[slice("one.mp4", 0, 100), slice("two.mp4", 125, 200)],
            &[100, 200]
        )
        .is_err());
        assert!(plan_native_media_slices(
            &[slice("one.mp4", 0, 100), slice("two.mp4", 90, 200)],
            &[100, 200]
        )
        .is_err());
        assert!(plan_native_media_slices(&[slice("", 0, 10)], &[10]).is_err());
        assert!(plan_native_media_slices(&[slice("one.mp4", 0, 11)], &[10]).is_err());
    }
}

#[cfg(test)]
mod audio_track_probe_tests {
    use super::{
        audio_filter_chain, decide_prepared_audio_signal, mp4_has_audio_track,
        parse_ffmpeg_volume_db, AudioSignalProbe, PreparedAudioSignalDecision,
        AUDIO_DENOISE_FILTER, AUDIO_DOWNMIX_FILTER, AUDIO_DOWNMIX_MAKEUP_FILTER,
        AUDIO_LOUDNESS_FILTER, AUDIO_MIC_PREGAIN_FILTER,
    };
    use std::io::Write;

    fn push_box(buf: &mut Vec<u8>, box_type: &[u8; 4], body: &[u8]) {
        let size = (8 + body.len()) as u32;
        buf.extend_from_slice(&size.to_be_bytes());
        buf.extend_from_slice(box_type);
        buf.extend_from_slice(body);
    }

    fn hdlr_body(handler_type: &[u8; 4]) -> Vec<u8> {
        let mut body = vec![0u8; 8]; // version+flags+pre_defined
        body.extend_from_slice(handler_type);
        body.extend_from_slice(&[0u8; 4]); // trailing reserved/name padding
        body
    }

    fn write_temp_mp4(bytes: &[u8]) -> std::path::PathBuf {
        static TEMP_COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
        let mut path = std::env::temp_dir();
        path.push(format!(
            "clips-audio-probe-test-{}-{}-{}.mp4",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos(),
            TEMP_COUNTER.fetch_add(1, std::sync::atomic::Ordering::Relaxed),
        ));
        let mut f = std::fs::File::create(&path).unwrap();
        f.write_all(bytes).unwrap();
        path
    }

    #[test]
    fn builds_native_audio_filter_chain_for_mic_noise_reduction() {
        assert_eq!(
            audio_filter_chain(false, false, false),
            AUDIO_LOUDNESS_FILTER
        );
        assert_eq!(
            audio_filter_chain(false, true, false),
            format!("{AUDIO_DENOISE_FILTER},{AUDIO_LOUDNESS_FILTER}")
        );
        assert_eq!(
            audio_filter_chain(false, true, true),
            format!("{AUDIO_DENOISE_FILTER},{AUDIO_MIC_PREGAIN_FILTER},{AUDIO_LOUDNESS_FILTER}")
        );
        assert_eq!(
            audio_filter_chain(true, true, false),
            format!(
                "{AUDIO_DOWNMIX_FILTER},{AUDIO_DOWNMIX_MAKEUP_FILTER},{AUDIO_DENOISE_FILTER},{AUDIO_LOUDNESS_FILTER}"
            )
        );
    }

    #[test]
    fn detects_audio_track_present() {
        let mut moov_body = Vec::new();
        let mut mdia_body = Vec::new();
        push_box(&mut mdia_body, b"hdlr", &hdlr_body(b"soun"));
        let mut trak_body = Vec::new();
        push_box(&mut trak_body, b"mdia", &mdia_body);
        push_box(&mut moov_body, b"trak", &trak_body);

        let mut file = Vec::new();
        push_box(&mut file, b"ftyp", b"isommp42");
        push_box(&mut file, b"moov", &moov_body);
        file.extend_from_slice(b"mdatSOMEFAKEVIDEODATA");

        let path = write_temp_mp4(&file);
        assert_eq!(mp4_has_audio_track(&path), Some(true));
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn detects_video_only_output_as_missing_audio() {
        let mut moov_body = Vec::new();
        let mut mdia_body = Vec::new();
        push_box(&mut mdia_body, b"hdlr", &hdlr_body(b"vide"));
        let mut trak_body = Vec::new();
        push_box(&mut trak_body, b"mdia", &mdia_body);
        push_box(&mut moov_body, b"trak", &trak_body);

        let mut file = Vec::new();
        push_box(&mut file, b"ftyp", b"isommp42");
        push_box(&mut file, b"moov", &moov_body);
        file.extend_from_slice(b"mdatSOMEFAKEVIDEODATA");

        let path = write_temp_mp4(&file);
        assert_eq!(mp4_has_audio_track(&path), Some(false));
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn detects_audio_track_among_multiple_tracks() {
        let mut video_mdia = Vec::new();
        push_box(&mut video_mdia, b"hdlr", &hdlr_body(b"vide"));
        let mut video_trak = Vec::new();
        push_box(&mut video_trak, b"mdia", &video_mdia);

        let mut audio_mdia = Vec::new();
        push_box(&mut audio_mdia, b"hdlr", &hdlr_body(b"soun"));
        let mut audio_trak = Vec::new();
        push_box(&mut audio_trak, b"mdia", &audio_mdia);

        let mut moov_body = Vec::new();
        push_box(&mut moov_body, b"trak", &video_trak);
        push_box(&mut moov_body, b"trak", &audio_trak);

        let mut file = Vec::new();
        push_box(&mut file, b"ftyp", b"isommp42");
        push_box(&mut file, b"moov", &moov_body);
        file.extend_from_slice(b"mdatSOMEFAKEVIDEODATA");

        let path = write_temp_mp4(&file);
        assert_eq!(mp4_has_audio_track(&path), Some(true));
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn missing_file_returns_none() {
        let path = std::env::temp_dir().join("clips-audio-probe-test-does-not-exist.mp4");
        assert_eq!(mp4_has_audio_track(&path), None);
    }

    #[test]
    fn no_moov_box_returns_false() {
        let mut file = Vec::new();
        push_box(&mut file, b"ftyp", b"isommp42");
        file.extend_from_slice(b"mdatSOMEFAKEVIDEODATA");

        let path = write_temp_mp4(&file);
        assert_eq!(mp4_has_audio_track(&path), Some(false));
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn parses_ffmpeg_volumedetect_output() {
        let stderr = "\
[Parsed_volumedetect_0 @ 0x123] mean_volume: -74.0 dB
[Parsed_volumedetect_0 @ 0x123] max_volume: -57.6 dB
";
        assert_eq!(parse_ffmpeg_volume_db(stderr, "mean_volume:"), Some(-74.0));
        assert_eq!(parse_ffmpeg_volume_db(stderr, "max_volume:"), Some(-57.6));
    }

    #[test]
    fn rejects_effectively_silent_prepared_audio() {
        let silent = AudioSignalProbe {
            mean_volume_db: Some(-74.0),
            max_volume_db: Some(-57.6),
        };
        let quiet_noise_peak = AudioSignalProbe {
            mean_volume_db: Some(-71.1),
            max_volume_db: Some(-47.4),
        };
        let audible = AudioSignalProbe {
            mean_volume_db: Some(-21.5),
            max_volume_db: Some(-1.4),
        };
        assert!(!silent.has_audible_signal());
        assert!(!quiet_noise_peak.has_audible_signal());
        assert!(audible.has_audible_signal());
    }

    #[test]
    fn publishes_quiet_recordings_but_preserves_audible_source_audio() {
        let silent = AudioSignalProbe {
            mean_volume_db: Some(f64::NEG_INFINITY),
            max_volume_db: Some(f64::NEG_INFINITY),
        };
        let audible = AudioSignalProbe {
            mean_volume_db: Some(-21.5),
            max_volume_db: Some(-1.4),
        };

        assert_eq!(
            decide_prepared_audio_signal(silent, Some(silent)),
            PreparedAudioSignalDecision::AcceptCandidate,
        );
        assert_eq!(
            decide_prepared_audio_signal(silent, Some(audible)),
            PreparedAudioSignalDecision::UseOriginal,
        );
    }
}

#[cfg(test)]
mod segment_recovery_tests {
    use super::{
        finalize_segment_unlocked, mark_pause_failure, media_durations_materially_match,
        recover_from_unusable_current_segment, take_and_finalize_active_session,
        validate_recording_segment_file, NativeFullscreenBackend, NativeFullscreenRecordingState,
        NativeFullscreenSession, RestartInfo, SegmentFinalize, MP4_RECORDING_MIME_TYPE,
    };
    use std::io::Write;
    use std::path::PathBuf;
    use std::sync::Arc;
    use std::time::{Duration, Instant};

    fn push_box(buf: &mut Vec<u8>, box_type: &[u8; 4], body: &[u8]) {
        let size = (8 + body.len()) as u32;
        buf.extend_from_slice(&size.to_be_bytes());
        buf.extend_from_slice(box_type);
        buf.extend_from_slice(body);
    }

    fn temp_path(name: &str) -> PathBuf {
        let mut path = std::env::temp_dir();
        path.push(format!(
            "clips-segment-recovery-{name}-{}-{}.mp4",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        path
    }

    fn write_mp4(path: &PathBuf, has_moov: bool) {
        let mut file = Vec::new();
        push_box(&mut file, b"ftyp", b"isommp42");
        if has_moov {
            push_box(&mut file, b"moov", &[]);
        }
        file.extend_from_slice(b"mdatSOMEFAKEVIDEODATA");
        let mut f = std::fs::File::create(path).unwrap();
        f.write_all(&file).unwrap();
    }

    fn test_session(segments: Vec<PathBuf>) -> NativeFullscreenSession {
        let now = Instant::now();
        NativeFullscreenSession {
            backend: None,
            path: segments
                .first()
                .cloned()
                .unwrap_or_else(|| temp_path("final")),
            mime_type: MP4_RECORDING_MIME_TYPE,
            started_at: now,
            started_at_ms: 1,
            start_uncertainty_ms: 1,
            width: Some(1280),
            height: Some(720),
            segments,
            pause_intervals: Vec::new(),
            current_segment_started_at: now.checked_sub(Duration::from_millis(250)).unwrap_or(now),
            lost_segment_duration: Duration::ZERO,
            lost_segment_count: 0,
            paused_at: None,
            pause_failure: None,
            finalizing: None,
            restart: RestartInfo {
                safe_id: "test".to_string(),
                live_upload_enabled: false,
                include_audio: true,
                capture_system_audio: false,
                include_camera_overlay: false,
                alignment_generation: 0,
                mic_captured_in_file: false,
                mic_device_id: None,
                mic_device_label: None,
                segment_counter: 0,
                target_display_id: None,
                require_target_display: false,
                target_window_id: None,
                target_window_dimensions: None,
                capture_region: None,
                own_storage: false,
                frame_rate: 24,
            },
            pending_recording_output: false,
            custom_pipeline: false,
            audio_cleanup_applied: false,
            #[cfg(target_os = "macos")]
            live_upload: None,
            had_live_upload: false,
            #[cfg(target_os = "macos")]
            rich_recording: None,
            disk_monitor_stop: None,
        }
    }

    #[test]
    fn a_slow_save_accepts_the_complete_clip_and_still_rejects_a_short_file() {
        let media_duration_ms = 257_677;
        let now = Instant::now();
        let started_at = now
            .checked_sub(Duration::from_millis(273_010))
            .unwrap_or(now);
        let stop_requested_at = started_at + Duration::from_millis(media_duration_ms);
        let path = temp_path("slow-save-duration");
        write_mp4(&path, true);
        let mut session = test_session(vec![path.clone()]);
        session.started_at = started_at;
        let state = NativeFullscreenRecordingState::default();
        *state.inner.lock().unwrap() = Some(session);

        let result =
            take_and_finalize_active_session(&state, Some("test"), stop_requested_at, |_| {});
        let _ = std::fs::remove_file(path);
        let result = result.unwrap();
        assert_eq!(result.stop_outcome, Ok(()));
        assert_eq!(result.consolidate_outcome, Ok(()));
        assert_eq!(result.duration_ms, u128::from(media_duration_ms));
        assert!(media_durations_materially_match(
            result.duration_ms,
            u128::from(media_duration_ms)
        ));
        assert!(!media_durations_materially_match(
            result.duration_ms,
            220_000
        ));
    }

    #[test]
    fn stop_while_paused_or_finalizing_preserves_the_capture_boundary() {
        let started_at = Instant::now();
        let capture_ended_at = started_at + Duration::from_secs(30);
        let stop_requested_at = capture_ended_at + Duration::from_secs(20);
        for paused in [true, false] {
            let path = temp_path("paused-or-finalizing");
            write_mp4(&path, true);
            let mut session = test_session(vec![path.clone()]);
            session.started_at = started_at;
            session.complete_pause(started_at, started_at + Duration::from_secs(5));
            if paused {
                session.paused_at = Some(capture_ended_at);
            } else {
                let pending = SegmentFinalize::new(false, capture_ended_at);
                pending.finish(Ok(()));
                session.finalizing = Some(Arc::new(pending));
            }
            let state = NativeFullscreenRecordingState::default();
            *state.inner.lock().unwrap() = Some(session);

            let result = take_and_finalize_active_session(&state, None, stop_requested_at, |_| {});
            let _ = std::fs::remove_file(path);
            assert_eq!(result.unwrap().duration_ms, 25_000);
        }
    }

    #[test]
    fn stop_during_a_slow_file_switch_keeps_the_stream_end_time() {
        let started_at = Instant::now()
            .checked_sub(Duration::from_secs(40))
            .unwrap_or_else(Instant::now);
        let stream_ended_at = started_at + Duration::from_secs(30);
        let stop_requested_at = started_at + Duration::from_secs(42);
        let path = temp_path("slow-file-switch");
        write_mp4(&path, true);
        let mut session = test_session(vec![path.clone()]);
        session.started_at = started_at;
        let (release_save, save) = std::sync::mpsc::channel();
        session.backend = Some(NativeFullscreenBackend::TestStream {
            ended_at: Some(stream_ended_at),
            save: Some(save),
        });
        let state = NativeFullscreenRecordingState::default();
        *state.inner.lock().unwrap() = Some(session);

        std::thread::scope(|scope| {
            let save = scope
                .spawn(|| finalize_segment_unlocked(&state, state.inner.lock().unwrap()).is_some());
            let deadline = Instant::now() + Duration::from_secs(10);
            loop {
                let pending = state.inner.try_lock().is_ok_and(|guard| {
                    guard
                        .as_ref()
                        .is_some_and(|session| session.finalizing.is_some())
                });
                if pending {
                    break;
                }
                assert!(
                    Instant::now() < deadline,
                    "file switch save never became pending"
                );
                std::thread::yield_now();
            }

            let stop = scope.spawn(|| {
                take_and_finalize_active_session(&state, None, stop_requested_at, |_| {})
            });
            loop {
                let taken = state.inner.try_lock().is_ok_and(|guard| guard.is_none());
                if taken {
                    break;
                }
                assert!(
                    Instant::now() < deadline,
                    "Stop did not take over the pending save"
                );
                std::thread::yield_now();
            }
            drop(release_save);

            let result = stop.join().unwrap().unwrap();
            assert!(!save.join().unwrap());
            assert_eq!(result.stop_outcome, Ok(()));
            assert_eq!(result.consolidate_outcome, Ok(()));
            assert_eq!(result.duration_ms, 30_000);
        });
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn stop_requested_during_hard_resume_keeps_the_pre_pause_duration() {
        let started_at = Instant::now();
        let paused_at = started_at + Duration::from_secs(30);
        let resumed_at = paused_at + Duration::from_secs(30);
        let path = temp_path("stop-during-hard-resume");
        write_mp4(&path, true);
        let mut session = test_session(vec![path.clone()]);
        session.started_at = started_at;
        session.current_segment_started_at = resumed_at;
        session.complete_pause(paused_at, resumed_at);
        let state = NativeFullscreenRecordingState::default();
        *state.inner.lock().unwrap() = Some(session);

        // Stop was requested while resume still held the lock.
        let stop_requested_at = paused_at + Duration::from_secs(10);
        let result = take_and_finalize_active_session(&state, None, stop_requested_at, |_| {});
        let _ = std::fs::remove_file(path);
        let result = result.unwrap();
        assert_eq!(result.stop_outcome, Ok(()));
        assert_eq!(result.consolidate_outcome, Ok(()));
        assert_eq!(result.duration_ms, 30_000);
    }

    #[test]
    fn failed_pause_enters_an_explicit_recoverable_state() {
        let mut session = test_session(Vec::new());
        let pause_started = session.started_at;
        session.paused_at = Some(pause_started);
        let message = mark_pause_failure(&mut session, "backend finalize failed");

        assert_eq!(message, "backend finalize failed");
        assert_eq!(session.paused_at, Some(pause_started));
        assert_eq!(
            session.pause_failure.as_deref(),
            Some("backend finalize failed")
        );
        assert!(session.backend.is_none());
    }

    #[test]
    fn drops_unusable_last_segment_when_empty_recovery_allowed() {
        let good = temp_path("good");
        let bad = temp_path("bad");
        write_mp4(&good, true);
        write_mp4(&bad, false);

        let mut session = test_session(vec![good.clone(), bad.clone()]);
        let ended_at = session.current_segment_started_at + Duration::from_millis(250);
        assert!(recover_from_unusable_current_segment(
            &mut session,
            "test pause",
            true,
            ended_at,
        ));
        assert_eq!(session.segments, vec![good.clone()]);
        assert_eq!(session.lost_segment_count, 1);
        assert_eq!(session.lost_segment_duration, Duration::from_millis(250));
        assert!(!bad.exists());

        let _ = std::fs::remove_file(good);
    }

    #[test]
    fn keeps_only_bad_segment_when_empty_recovery_disallowed() {
        let bad = temp_path("only-bad");
        write_mp4(&bad, false);

        let mut session = test_session(vec![bad.clone()]);
        assert!(!recover_from_unusable_current_segment(
            &mut session,
            "final stop",
            false,
            Instant::now(),
        ));
        assert_eq!(session.segments, vec![bad.clone()]);
        assert_eq!(session.lost_segment_count, 0);
        assert!(bad.exists());

        let _ = std::fs::remove_file(bad);
    }

    #[test]
    fn keeps_playable_last_segment() {
        let first = temp_path("first");
        let second = temp_path("second");
        write_mp4(&first, true);
        write_mp4(&second, true);

        let mut session = test_session(vec![first.clone(), second.clone()]);
        assert!(!recover_from_unusable_current_segment(
            &mut session,
            "test pause",
            true,
            Instant::now(),
        ));
        assert_eq!(session.segments, vec![first.clone(), second.clone()]);
        assert_eq!(session.lost_segment_count, 0);

        let _ = std::fs::remove_file(first);
        let _ = std::fs::remove_file(second);
    }

    #[test]
    fn concat_validation_rejects_bad_middle_segment() {
        let first = temp_path("middle-first");
        let bad = temp_path("middle-bad");
        let last = temp_path("middle-last");
        write_mp4(&first, true);
        write_mp4(&bad, false);
        write_mp4(&last, true);

        let mut error = None;
        for path in [&first, &bad, &last] {
            if let Err(err) = validate_recording_segment_file(path) {
                error = Some(err);
                break;
            }
        }

        let err = error.expect("bad middle segment should fail concat validation");
        assert!(err.contains("missing playback metadata"));
        assert!(err.contains(bad.to_string_lossy().as_ref()));

        let _ = std::fs::remove_file(first);
        let _ = std::fs::remove_file(bad);
        let _ = std::fs::remove_file(last);
    }
}
