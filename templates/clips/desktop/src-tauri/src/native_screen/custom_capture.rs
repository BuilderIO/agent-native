use super::*;
pub(crate) use crate::capture_pcm::extract_mono_audio;
use crate::capture_pcm::{extract_interleaved_stereo, AudioStreamBasicDescription};
use screencapturekit::error::SCError;
use screencapturekit::stream::delegate_trait::SCStreamDelegateTrait;
use std::collections::BTreeMap;
use std::io::{Seek, SeekFrom, Write};
use std::sync::RwLock;
use tauri::{AppHandle, Emitter};

mod audio_writer;
mod camera_writer;
mod screen_writer;
mod track_writer;
pub(super) use audio_writer::{start_audio_capture, AudioCapture, RichAudioTaps};
pub(super) use camera_writer::{start_camera_capture, CameraCapture};
pub(super) use screen_writer::{start_screen_capture, ScreenCapture};

const AV_WRITER_STATUS_COMPLETED: i64 = 2;
const AUDIO_FORMAT_AAC: i64 = 0x6161_6320;
const OUTPUT_SEGMENT_INTERVAL_SECONDS: i64 = 1;
pub(super) const CAPTURE_VIDEO_BPP: f64 = 0.15;
// AVAssetWriter closes the first media fragment once it accepts a second video
// frame past the first segment boundary. ScreenCaptureKit only delivers a frame
// when the screen changes, so a still screen never gets there.
const FIRST_FRAGMENT_CLOSING_FRAMES: u64 = 2;
// How long the writer gets to emit that fragment after accepting its closing
// frame before startup or the watchdog counts it as stuck (about 50 ms on an M4).
const FIRST_FRAGMENT_LATENCY: Duration = Duration::from_millis(500);
// A backed-up writer drops frames and may never accept a closing one, so being
// offered this many frames past the boundary without accepting one also counts
// as stuck: half a second of frames at NATIVE_CAPTURE_FPS on top of the closing
// ones.
const FIRST_FRAGMENT_STUCK_OFFERED_FRAMES: u64 =
    FIRST_FRAGMENT_CLOSING_FRAMES + NATIVE_CAPTURE_FPS as u64 / 2;

const CAPTURE_STALL_TIMEOUT: Duration = Duration::from_secs(4);
const CAPTURE_WATCHDOG_POLL: Duration = Duration::from_millis(1000);
const CAPTURE_FIRST_SAMPLE_TIMEOUT: Duration = Duration::from_secs(4);
const CAPTURE_FIRST_FRAGMENT_TIMEOUT: Duration = Duration::from_secs(3);
const AUDIO_FENCE_LOOKBEHIND_SECONDS: f64 = 2.0;
const CAPTURE_MAX_RESTARTS: u32 = 5;
/// Window for the effective-fps diagnostic a Rewind producer logs: one line
/// per window, so an hours-long capture stays a few hundred lines an hour.
const EFFECTIVE_FPS_WINDOW: Duration = Duration::from_secs(10);

pub(crate) struct CaptureWatch {
    last_activity: Mutex<Instant>,
    stream_stopped: Mutex<Option<String>>,
    user_stopped: AtomicBool,
    paused: AtomicBool,
    screen_samples: AtomicU64,
    usable_screen_samples: AtomicU64,
    system_audio_samples: AtomicU64,
    microphone_samples: AtomicU64,
    /// Rewind producers measure their delivered cadence; `None` elsewhere.
    effective_fps: Option<Mutex<EffectiveFpsWindow>>,
}

/// Counts usable screen samples over a fixed window so the capture log shows
/// the cadence ScreenCaptureKit actually delivered, not just the one asked for.
struct EffectiveFpsWindow {
    started: Instant,
    samples: u64,
}

impl EffectiveFpsWindow {
    fn new(now: Instant) -> Self {
        Self {
            started: now,
            samples: 0,
        }
    }

    /// Count one sample; at the end of a window, return its effective fps,
    /// sample count and length, and start the next window.
    fn note(&mut self, now: Instant) -> Option<(f64, u64, Duration)> {
        self.samples = self.samples.saturating_add(1);
        let elapsed = now.saturating_duration_since(self.started);
        if elapsed < EFFECTIVE_FPS_WINDOW {
            return None;
        }
        let window = (
            self.samples as f64 / elapsed.as_secs_f64(),
            self.samples,
            elapsed,
        );
        *self = Self::new(now);
        Some(window)
    }
}

impl CaptureWatch {
    fn with_effective_fps(effective_fps: bool) -> Self {
        Self {
            last_activity: Mutex::new(Instant::now()),
            stream_stopped: Mutex::new(None),
            user_stopped: AtomicBool::new(false),
            paused: AtomicBool::new(false),
            screen_samples: AtomicU64::new(0),
            usable_screen_samples: AtomicU64::new(0),
            system_audio_samples: AtomicU64::new(0),
            microphone_samples: AtomicU64::new(0),
            effective_fps: effective_fps
                .then(|| Mutex::new(EffectiveFpsWindow::new(Instant::now()))),
        }
    }

    fn note_activity(&self) {
        if let Ok(mut guard) = self.last_activity.lock() {
            *guard = Instant::now();
        }
    }

    fn note_sample(&self, of_type: SCStreamOutputType, usable_screen: bool) {
        let (counter, label) = match of_type {
            SCStreamOutputType::Screen => (&self.screen_samples, "screen"),
            SCStreamOutputType::Audio => (&self.system_audio_samples, "system-audio"),
            SCStreamOutputType::Microphone => (&self.microphone_samples, "microphone"),
        };
        let count = counter.fetch_add(1, Ordering::Relaxed) + 1;
        if count == 1 {
            crate::logfile::diagnostic(&format!("[capture-health] first {label} sample callback"));
        }
        if usable_screen {
            let usable = self.usable_screen_samples.fetch_add(1, Ordering::Relaxed) + 1;
            if usable == 1 {
                crate::logfile::diagnostic("[capture-health] first usable screen sample");
            }
            let window = self
                .effective_fps
                .as_ref()
                .and_then(|window| window.lock().ok()?.note(Instant::now()));
            if let Some((effective_fps, samples, elapsed)) = window {
                crate::logfile::diagnostic(&format!(
                    "[capture-profile] effective_fps={effective_fps:.2} usable_samples={samples} window_ms={}",
                    elapsed.as_millis()
                ));
            }
        }
    }

    fn sample_counts(&self) -> (u64, u64, u64, u64) {
        (
            self.screen_samples.load(Ordering::Relaxed),
            self.usable_screen_samples.load(Ordering::Relaxed),
            self.system_audio_samples.load(Ordering::Relaxed),
            self.microphone_samples.load(Ordering::Relaxed),
        )
    }

    fn since_activity(&self) -> Duration {
        self.last_activity
            .lock()
            .map(|t| t.elapsed())
            .unwrap_or_default()
    }

    fn note_stream_stopped(&self, reason: String) {
        if let Ok(mut guard) = self.stream_stopped.lock() {
            if guard.is_none() {
                *guard = Some(reason);
            }
        }
    }

    fn take_stream_stopped(&self) -> Option<String> {
        self.stream_stopped.lock().ok().and_then(|mut g| g.take())
    }

    fn note_user_stopped(&self) {
        self.user_stopped.store(true, Ordering::SeqCst);
    }

    fn user_stopped(&self) -> bool {
        self.user_stopped.load(Ordering::SeqCst)
    }

    fn set_paused(&self, paused: bool) {
        self.paused.store(paused, Ordering::SeqCst);
    }

    fn is_paused(&self) -> bool {
        self.paused.load(Ordering::SeqCst)
    }
}

const AV_ASSET_WRITER_SEGMENT_TYPE_INITIALIZATION: isize = 1;
const AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE: isize = 2;

#[derive(Clone, Copy, PartialEq, Eq)]
enum CustomWriterOutput {
    Standard,
    RewindCmaf,
    ClipHls,
}

impl CustomWriterOutput {
    fn segmented(self) -> bool {
        !matches!(self, Self::Standard)
    }

    fn preserves_separate_audio(self) -> bool {
        matches!(self, Self::RewindCmaf)
    }
}

fn segmented_output_enabled(output: CustomWriterOutput, live_upload_enabled: bool) -> bool {
    output.segmented() || live_upload_enabled
}

fn live_audio_mixing_enabled(
    output: CustomWriterOutput,
    include_audio: bool,
    _capture_system_audio: bool,
) -> bool {
    include_audio && !output.preserves_separate_audio()
}

pub(crate) fn audio_sidecar_path(video_path: &Path, source: &str) -> PathBuf {
    let stem = video_path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("segment");
    video_path.with_file_name(format!("{stem}.{source}.wav"))
}

struct FloatWavWriter {
    file: std::fs::File,
    data_bytes: u32,
    sample_rate: u32,
}

impl FloatWavWriter {
    fn create(path: &Path, sample_rate: u32) -> Result<Self, String> {
        let mut file = std::fs::File::create(path)
            .map_err(|error| format!("audio sidecar create failed: {error}"))?;
        file.write_all(&[0u8; 44])
            .map_err(|error| format!("audio sidecar header reserve failed: {error}"))?;
        Ok(Self {
            file,
            data_bytes: 0,
            sample_rate,
        })
    }

    fn append_at(&mut self, samples: &[f32], start_seconds: f64) -> Result<(), String> {
        let target = (start_seconds.max(0.0) * self.sample_rate as f64).round() as usize;
        let current = self.data_bytes as usize / 4;
        if target > current {
            for _ in 0..target.saturating_sub(current) {
                self.file
                    .write_all(&0.0f32.to_le_bytes())
                    .map_err(|error| format!("audio sidecar silence write failed: {error}"))?;
            }
            self.data_bytes = self
                .data_bytes
                .saturating_add((target.saturating_sub(current) as u32).saturating_mul(4));
        }
        let current = self.data_bytes as usize / 4;
        let skip = current.saturating_sub(target).min(samples.len());
        for sample in &samples[skip..] {
            self.file
                .write_all(&sample.to_le_bytes())
                .map_err(|error| format!("audio sidecar write failed: {error}"))?;
        }
        self.data_bytes = self
            .data_bytes
            .saturating_add(((samples.len() - skip) as u32).saturating_mul(4));
        Ok(())
    }

    fn finish(mut self) -> Result<(), String> {
        let riff_size = 36u32.saturating_add(self.data_bytes);
        let byte_rate = self.sample_rate.saturating_mul(4);
        let mut header = Vec::with_capacity(44);
        header.extend_from_slice(b"RIFF");
        header.extend_from_slice(&riff_size.to_le_bytes());
        header.extend_from_slice(b"WAVEfmt ");
        header.extend_from_slice(&16u32.to_le_bytes());
        header.extend_from_slice(&3u16.to_le_bytes());
        header.extend_from_slice(&1u16.to_le_bytes());
        header.extend_from_slice(&self.sample_rate.to_le_bytes());
        header.extend_from_slice(&byte_rate.to_le_bytes());
        header.extend_from_slice(&4u16.to_le_bytes());
        header.extend_from_slice(&32u16.to_le_bytes());
        header.extend_from_slice(b"data");
        header.extend_from_slice(&self.data_bytes.to_le_bytes());
        self.file
            .seek(SeekFrom::Start(0))
            .and_then(|_| self.file.write_all(&header))
            .and_then(|_| self.file.flush())
            .and_then(|_| self.file.sync_all())
            .map_err(|error| format!("audio sidecar finalize failed: {error}"))
    }
}

struct AudioSidecarState {
    system: Option<FloatWavWriter>,
    microphone: Option<FloatWavWriter>,
    failed: Option<String>,
    segment_base_pts: Option<f64>,
    latest_end_pts: Option<f64>,
    session_start_pts: Option<f64>,
    fence_pending: bool,
    queued: std::collections::VecDeque<QueuedAudio>,
}

struct QueuedAudio {
    microphone: bool,
    samples: Vec<f32>,
    sample_rate: f64,
    pts_seconds: f64,
}

struct AudioSidecarManager {
    state: Mutex<AudioSidecarState>,
    sources: crate::capture_audio_bus::AudioSources,
}

impl AudioSidecarManager {
    fn create(
        video_path: &Path,
        sources: crate::capture_audio_bus::AudioSources,
    ) -> Result<Arc<Self>, String> {
        let system = sources
            .system
            .then(|| FloatWavWriter::create(&audio_sidecar_path(video_path, "system"), 48_000))
            .transpose()?;
        let microphone = sources
            .microphone
            .then(|| FloatWavWriter::create(&audio_sidecar_path(video_path, "microphone"), 48_000))
            .transpose()?;
        Ok(Arc::new(Self {
            state: Mutex::new(AudioSidecarState {
                system,
                microphone,
                failed: None,
                segment_base_pts: None,
                latest_end_pts: None,
                session_start_pts: None,
                fence_pending: false,
                queued: std::collections::VecDeque::new(),
            }),
            sources,
        }))
    }

    fn append(
        &self,
        microphone: bool,
        samples: &[f32],
        sample_rate: f64,
        pts_seconds: f64,
        session_start_seconds: f64,
    ) {
        let Ok(mut state) = self.state.lock() else {
            return;
        };
        if state.failed.is_some() {
            return;
        }
        if (sample_rate - 48_000.0).abs() > 1.0 {
            state.failed = Some(format!(
                "audio sidecar received unsupported sample rate {sample_rate}"
            ));
            return;
        }
        state.session_start_pts.get_or_insert(session_start_seconds);
        state.queued.push_back(QueuedAudio {
            microphone,
            samples: samples.to_vec(),
            sample_rate,
            pts_seconds,
        });
        if !state.fence_pending {
            let cutoff = pts_seconds - AUDIO_FENCE_LOOKBEHIND_SECONDS;
            Self::flush_complete_buffers_before(&mut state, cutoff, session_start_seconds);
        }
    }

    fn flush_complete_buffers_before(
        state: &mut AudioSidecarState,
        cutoff_pts: f64,
        session_start_seconds: f64,
    ) {
        while state.queued.front().is_some_and(|buffer| {
            buffer.pts_seconds + buffer.samples.len() as f64 / buffer.sample_rate <= cutoff_pts
        }) {
            let buffer = state.queued.pop_front().expect("front checked above");
            Self::append_locked(
                state,
                buffer.microphone,
                &buffer.samples,
                buffer.sample_rate,
                buffer.pts_seconds,
                session_start_seconds,
            );
        }
    }

    fn flush_all(state: &mut AudioSidecarState, session_start_seconds: f64) {
        let queued = std::mem::take(&mut state.queued);
        for buffer in queued {
            Self::append_locked(
                state,
                buffer.microphone,
                &buffer.samples,
                buffer.sample_rate,
                buffer.pts_seconds,
                session_start_seconds,
            );
        }
    }

    fn append_locked(
        state: &mut AudioSidecarState,
        microphone: bool,
        samples: &[f32],
        sample_rate: f64,
        pts_seconds: f64,
        session_start_seconds: f64,
    ) {
        let base = *state.segment_base_pts.get_or_insert(session_start_seconds);
        let skip = (((base - pts_seconds) * sample_rate).ceil() as isize)
            .clamp(0, samples.len() as isize) as usize;
        let samples = &samples[skip..];
        if samples.is_empty() {
            return;
        }
        let pts_seconds = pts_seconds + skip as f64 / sample_rate;
        let start_seconds = (pts_seconds - base).max(0.0);
        state.latest_end_pts = Some(
            state
                .latest_end_pts
                .unwrap_or(pts_seconds)
                .max(pts_seconds + samples.len() as f64 / sample_rate),
        );
        let writer = if microphone {
            state.microphone.as_mut()
        } else {
            state.system.as_mut()
        };
        if let Some(writer) = writer {
            if let Err(error) = writer.append_at(samples, start_seconds) {
                state.failed = Some(error);
            }
        }
    }

    fn begin_fence(&self) -> Result<(), String> {
        let mut state = self.state.lock().map_err(|error| error.to_string())?;
        if let Some(error) = state.failed.clone() {
            return Err(error);
        }
        if state.fence_pending {
            return Err("an audio sidecar fence is already pending".into());
        }
        state.fence_pending = true;
        Ok(())
    }

    fn complete_fence(&self, next_video_path: &Path, boundary_seconds: f64) -> Result<(), String> {
        let mut state = self.state.lock().map_err(|error| error.to_string())?;
        if let Some(error) = state.failed.clone() {
            return Err(error);
        }
        if !state.fence_pending {
            return Err("audio sidecar fence completed without a pending fence".into());
        }
        let session_start = state.session_start_pts.unwrap_or(0.0);
        let boundary_pts = session_start + boundary_seconds;
        let queued = std::mem::take(&mut state.queued);
        for buffer in &queued {
            let before = (((boundary_pts - buffer.pts_seconds) * buffer.sample_rate).round()
                as isize)
                .clamp(0, buffer.samples.len() as isize) as usize;
            if before > 0 {
                Self::append_locked(
                    &mut state,
                    buffer.microphone,
                    &buffer.samples[..before],
                    buffer.sample_rate,
                    buffer.pts_seconds,
                    session_start,
                );
            }
        }
        if let Some(writer) = state.system.take() {
            writer.finish()?;
        }
        if let Some(writer) = state.microphone.take() {
            writer.finish()?;
        }
        state.system = self
            .sources
            .system
            .then(|| FloatWavWriter::create(&audio_sidecar_path(next_video_path, "system"), 48_000))
            .transpose()?;
        state.microphone = self
            .sources
            .microphone
            .then(|| {
                FloatWavWriter::create(&audio_sidecar_path(next_video_path, "microphone"), 48_000)
            })
            .transpose()?;
        state.segment_base_pts = Some(boundary_pts);
        state.fence_pending = false;
        for buffer in queued {
            let after = (((boundary_pts - buffer.pts_seconds) * buffer.sample_rate).round()
                as isize)
                .clamp(0, buffer.samples.len() as isize) as usize;
            if after < buffer.samples.len() {
                Self::append_locked(
                    &mut state,
                    buffer.microphone,
                    &buffer.samples[after..],
                    buffer.sample_rate,
                    buffer.pts_seconds + after as f64 / buffer.sample_rate,
                    boundary_pts,
                );
            }
        }
        crate::logfile::diagnostic(&format!(
            "[capture-health] audio sidecars fenced at writer PTS {boundary_seconds:.6}s"
        ));
        Ok(())
    }

    fn cancel_fence(&self) {
        let Ok(mut state) = self.state.lock() else {
            return;
        };
        if !state.fence_pending {
            return;
        }
        let session_start = state.session_start_pts.unwrap_or(0.0);
        state.fence_pending = false;
        Self::flush_all(&mut state, session_start);
    }

    fn finish(&self) -> Result<(), String> {
        self.cancel_fence();
        let mut state = self.state.lock().map_err(|error| error.to_string())?;
        let session_start = state.session_start_pts.unwrap_or(0.0);
        Self::flush_all(&mut state, session_start);
        if let Some(writer) = state.system.take() {
            writer.finish()?;
        }
        if let Some(writer) = state.microphone.take() {
            writer.finish()?;
        }
        state.failed.clone().map_or(Ok(()), Err)
    }
}

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct ClosedSegmentFile {
    pub path: PathBuf,
    pub sequence: u64,
    pub media_fragments: u64,
    pub bytes_written: u64,
    pub boundary_seconds: Option<f64>,
}

pub(crate) struct SegmentFence {
    result: std::sync::mpsc::Receiver<Result<ClosedSegmentFile, String>>,
    audio_sidecars: Option<(Arc<AudioSidecarManager>, PathBuf)>,
}

impl SegmentFence {
    pub(crate) fn wait(self, timeout: Duration) -> Result<ClosedSegmentFile, String> {
        match self.result.recv_timeout(timeout) {
            Ok(Ok(closed)) => {
                if let Some((sidecars, next_path)) = self.audio_sidecars {
                    let boundary = closed.boundary_seconds.ok_or_else(|| {
                        sidecars.cancel_fence();
                        "AVAssetWriter did not report the video fragment boundary".to_string()
                    })?;
                    sidecars.complete_fence(&next_path, boundary)?;
                }
                Ok(closed)
            }
            Ok(Err(error)) => {
                if let Some((sidecars, _)) = self.audio_sidecars {
                    sidecars.cancel_fence();
                }
                Err(error)
            }
            Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {
                if let Some((sidecars, _)) = self.audio_sidecars {
                    sidecars.cancel_fence();
                }
                Err("fragment fence timed out".into())
            }
            Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => {
                if let Some((sidecars, _)) = self.audio_sidecars {
                    sidecars.cancel_fence();
                }
                Err("fragment fence was cancelled before completion".into())
            }
        }
    }
}

struct PendingFence {
    next_path: PathBuf,
    completion: std::sync::mpsc::Sender<Result<ClosedSegmentFile, String>>,
}

struct SegmentSinkState {
    file: std::fs::File,
    path: PathBuf,
    sequence: u64,
    bytes_written: u64,
    media_fragments: u64,
    init_segment: Option<Vec<u8>>,
    pending_fences: std::collections::VecDeque<PendingFence>,
    failed: Option<String>,
}

#[derive(Clone, Copy, Debug, Default)]
struct SegmentProgress {
    bytes_written: u64,
    media_fragments: u64,
    has_initialization: bool,
}

impl SegmentProgress {
    fn has_media(&self) -> bool {
        self.has_initialization && self.media_fragments > 0 && self.bytes_written > 0
    }
}

pub(super) struct SegmentSink {
    state: Mutex<SegmentSinkState>,
    /// Logs the recording's capture-health milestones; off for track files.
    diagnostics: bool,
}

impl SegmentSink {
    fn create(path: &Path) -> Result<Arc<Self>, String> {
        Self::create_with(path, true)
    }

    fn create_with(path: &Path, diagnostics: bool) -> Result<Arc<Self>, String> {
        let file = std::fs::File::create(path)
            .map_err(|e| format!("could not create recording file {}: {e}", path.display()))?;
        Ok(Arc::new(Self {
            diagnostics,
            state: Mutex::new(SegmentSinkState {
                file,
                path: path.to_path_buf(),
                sequence: 0,
                bytes_written: 0,
                media_fragments: 0,
                init_segment: None,
                pending_fences: std::collections::VecDeque::new(),
                failed: None,
            }),
        }))
    }

    fn fail(state: &mut SegmentSinkState, error: String) {
        if state.failed.is_none() {
            state.failed = Some(error.clone());
        }
        while let Some(fence) = state.pending_fences.pop_front() {
            let _ = fence.completion.send(Err(error.clone()));
        }
    }

    fn write_current(state: &mut SegmentSinkState, bytes: &[u8]) -> Result<(), String> {
        use std::io::Write;
        state
            .file
            .write_all(bytes)
            .map_err(|err| format!("segment write failed: {err}"))?;
        state.bytes_written = state.bytes_written.saturating_add(bytes.len() as u64);
        Ok(())
    }

    fn failure(&self) -> Option<String> {
        match self.state.lock() {
            Ok(guard) => guard.failed.clone(),
            Err(_) => Some("segment output lock poisoned".to_string()),
        }
    }

    fn progress(&self) -> SegmentProgress {
        self.state
            .lock()
            .map(|state| SegmentProgress {
                bytes_written: state.bytes_written,
                media_fragments: state.media_fragments,
                has_initialization: state.init_segment.is_some(),
            })
            .unwrap_or_default()
    }

    fn cancel_pending(&self, error: &str) {
        if let Ok(mut state) = self.state.lock() {
            while let Some(fence) = state.pending_fences.pop_front() {
                let _ = fence.completion.send(Err(error.to_owned()));
            }
        }
    }

    pub(crate) fn fence(&self, next_path: PathBuf) -> Result<SegmentFence, String> {
        let mut state = self.state.lock().map_err(|e| e.to_string())?;
        if let Some(error) = state.failed.clone() {
            return Err(error);
        }
        if next_path == state.path
            || state
                .pending_fences
                .iter()
                .any(|f| f.next_path == next_path)
        {
            return Err("fragment fence path is already active or pending".into());
        }
        let (completion, result) = std::sync::mpsc::channel();
        state.pending_fences.push_back(PendingFence {
            next_path,
            completion,
        });
        Ok(SegmentFence {
            result,
            audio_sidecars: None,
        })
    }

    fn append(&self, bytes: &[u8], segment_type: isize, boundary_seconds: Option<f64>) {
        let Ok(mut state) = self.state.lock() else {
            return;
        };
        if state.failed.is_some() {
            return;
        }
        match segment_type {
            AV_ASSET_WRITER_SEGMENT_TYPE_INITIALIZATION => {
                state.init_segment = Some(bytes.to_vec());
                if self.diagnostics {
                    crate::logfile::diagnostic(&format!(
                        "[capture-health] writer initialization segment: {} bytes",
                        bytes.len()
                    ));
                }
                if state.media_fragments == 0 && state.bytes_written == 0 {
                    if let Err(error) = Self::write_current(&mut state, bytes) {
                        Self::fail(&mut state, error);
                    }
                }
            }
            AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE => {
                let Some(init) = state.init_segment.clone() else {
                    Self::fail(
                        &mut state,
                        "media fragment arrived before initialization segment".into(),
                    );
                    return;
                };
                if state.media_fragments > 0 && !state.pending_fences.is_empty() {
                    let fence = state.pending_fences.pop_front().expect("checked above");
                    use std::io::Write;
                    let closed = ClosedSegmentFile {
                        path: state.path.clone(),
                        sequence: state.sequence,
                        media_fragments: state.media_fragments,
                        bytes_written: state.bytes_written,
                        boundary_seconds,
                    };
                    let rotate = (|| -> Result<(), String> {
                        state
                            .file
                            .flush()
                            .map_err(|e| format!("segment flush failed: {e}"))?;
                        state
                            .file
                            .sync_all()
                            .map_err(|e| format!("segment sync failed: {e}"))?;
                        let mut next = std::fs::File::create(&fence.next_path).map_err(|e| {
                            format!(
                                "could not create fenced recording file {}: {e}",
                                fence.next_path.display()
                            )
                        })?;
                        next.write_all(&init)
                            .map_err(|e| format!("segment init write failed: {e}"))?;
                        state.file = next;
                        state.path = fence.next_path.clone();
                        state.sequence = state.sequence.saturating_add(1);
                        state.bytes_written = init.len() as u64;
                        state.media_fragments = 0;
                        Self::write_current(&mut state, bytes)?;
                        state.media_fragments = 1;
                        Ok(())
                    })();
                    match rotate {
                        Ok(()) => {
                            let _ = fence.completion.send(Ok(closed));
                        }
                        Err(error) => {
                            let _ = fence.completion.send(Err(error.clone()));
                            Self::fail(&mut state, error);
                        }
                    }
                } else if let Err(error) = Self::write_current(&mut state, bytes) {
                    Self::fail(&mut state, error);
                } else {
                    state.media_fragments = state.media_fragments.saturating_add(1);
                    if state.media_fragments == 1 && self.diagnostics {
                        crate::logfile::diagnostic(&format!(
                            "[capture-health] first writer media fragment: {} bytes",
                            bytes.len()
                        ));
                    }
                }
            }
            _ => Self::fail(
                &mut state,
                format!("unsupported AVAssetWriter segment type {segment_type}"),
            ),
        }
    }
}

struct SegmentDelegateIvars {
    sink: Arc<SegmentSink>,
}

objc2::define_class!(
    // SAFETY: NSObject has no subclassing requirements and the type has no
    // Drop impl. Methods are called by AVFoundation on its own serial queue.
    #[unsafe(super(objc2::runtime::NSObject))]
    #[name = "ClipsSegmentWriterDelegate"]
    #[ivars = SegmentDelegateIvars]
    struct SegmentWriterDelegate;

    impl SegmentWriterDelegate {
        #[unsafe(method(assetWriter:didOutputSegmentData:segmentType:segmentReport:))]
        fn did_output_segment(
            &self,
            _writer: *mut objc2::runtime::AnyObject,
            data: *mut objc2::runtime::AnyObject,
            segment_type: isize,
            segment_report: *mut objc2::runtime::AnyObject,
        ) {
            let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                if data.is_null() {
                    return;
                }
                let (ptr, len): (*const std::ffi::c_void, usize) = unsafe {
                    (
                        objc2::msg_send![&*data, bytes],
                        objc2::msg_send![&*data, length],
                    )
                };
                if ptr.is_null() || len == 0 {
                    return;
                }
                let bytes = unsafe { std::slice::from_raw_parts(ptr as *const u8, len) };
                let boundary_seconds = if segment_report.is_null() {
                    None
                } else {
                    let reports: *mut objc2::runtime::AnyObject = unsafe {
                        objc2::msg_send![&*segment_report, trackReports]
                    };
                    let count: usize = if reports.is_null() { 0 } else { unsafe { objc2::msg_send![&*reports, count] } };
                    if count == 0 {
                        None
                    } else {
                        let track: *mut objc2::runtime::AnyObject = unsafe { objc2::msg_send![&*reports, objectAtIndex: 0usize] };
                        let earliest: ObjcCMTime = unsafe { objc2::msg_send![&*track, earliestPresentationTimeStamp] };
                        ((earliest.flags & 1) != 0 && earliest.timescale > 0)
                            .then_some(earliest.value as f64 / earliest.timescale as f64)
                    }
                };
                use objc2::DefinedClass;
                self.ivars().sink.append(bytes, segment_type, boundary_seconds);
            }));
        }
    }
);

impl SegmentWriterDelegate {
    fn new(sink: Arc<SegmentSink>) -> objc2::rc::Retained<Self> {
        use objc2::AllocAnyThread;
        let this = Self::alloc().set_ivars(SegmentDelegateIvars { sink });
        unsafe { objc2::msg_send![super(this), init] }
    }
}

pub(crate) struct CustomScreenCaptureWriter {
    inner: Arc<Mutex<CustomScreenCaptureWriterState>>,
    mixer: Option<Arc<Mutex<LiveAudioMixer>>>,
    started: Arc<AtomicBool>,
    session_start_bits: Arc<AtomicU64>,
    // Host time of the first video frame the writer accepted; NaN until then.
    first_video_append_bits: Arc<AtomicU64>,
    appends_closed: Arc<AtomicBool>,
    dropped_samples: Arc<AtomicU64>,
    pause_offset_bits: Arc<AtomicU64>,
    audio_producer: Option<crate::capture_audio_bus::AudioProducer>,
    audio_sidecars: Option<Arc<AudioSidecarManager>>,
    /// The live mixer denoises and boosts the mic (`MicAutoGain`): the
    /// output mixes live with voice cleanup on.
    applies_mic_auto_gain: bool,
    /// The live mixer also carries system audio, which keeps its output (and
    /// so its mic gain stage) running through gaps in the mic.
    mixes_system_audio: bool,
    /// Unique per writer (shared by its clones); keys the mic meter's state.
    meter_id: u64,
    /// The mixer timeline as the last mic buffer was pushed, taken under the
    /// mixer lock together with that push.
    mic_meter_snapshot: Arc<Mutex<Option<MixerMicSnapshot>>>,
    rich_audio: Arc<RichAudioTaps>,
}

struct CustomScreenCaptureWriterState {
    writer: objc2::rc::Retained<objc2::runtime::AnyObject>,
    video_input: objc2::rc::Retained<objc2::runtime::AnyObject>,
    system_audio_input: Option<objc2::rc::Retained<objc2::runtime::AnyObject>>,
    mic_audio_input: Option<objc2::rc::Retained<objc2::runtime::AnyObject>>,
    mixed_audio_input: Option<objc2::rc::Retained<objc2::runtime::AnyObject>>,
    segmented: bool,
    segment_sink: Option<Arc<SegmentSink>>,
    #[allow(dead_code)]
    segment_delegate: Option<objc2::rc::Retained<SegmentWriterDelegate>>,
    session_start_time: Option<(i64, i32)>,
    // Counted before the writer can drop a frame, so a backed-up writer isn't
    // mistaken for a still screen.
    video_frames_past_first_segment: u64,
    video_frames_accepted_past_first_segment: u64,
    // When the writer accepted the frame that should close the first fragment.
    first_fragment_closing_frame_at: Option<Instant>,
    // Set when startup accepted the capture before its first fragment.
    awaiting_first_fragment: bool,
    finished: bool,
    failed: Option<String>,
    append_stats: std::collections::HashMap<&'static str, TrackAppendStats>,
}

mod track_labels {
    pub(super) const VIDEO: &str = "video";
    pub(super) const SYSTEM_AUDIO: &str = "system-audio";
    pub(super) const MIC_AUDIO: &str = "mic-audio";
    pub(super) const MIXED_AUDIO: &str = "mixed-audio";
}

#[derive(Default, Clone, Copy)]
struct TrackAppendStats {
    appended: u64,
    last_pts_seconds: Option<f64>,
    pts_regressions: u64,
}

// SAFETY: `Retained<AnyObject>` is `!Send`/`!Sync` by default because objc2
// cannot know an arbitrary object's threading contract. Here every
// Objective-C call on the retained writer/input handles (`startWriting`,
// `startSessionAtSourceTime:`, `appendSampleBuffer:`, `markAsFinished`,
// `finishWriting…`, `status`/`error` reads) happens while holding the `inner`
// mutex, so access is serialized even though callbacks arrive on multiple SCK
// dispatch queues. The remaining shared fields are lock-free atomics
// (`started`, `session_start_bits`, `appends_closed`, `dropped_samples`), and
// the mixer holds no Objective-C state and lives behind its own mutex.
// Objective-C retain/release itself is atomic, so moving the retained
// pointers across threads is sound.
unsafe impl Send for CustomScreenCaptureWriter {}
unsafe impl Sync for CustomScreenCaptureWriter {}
unsafe impl Send for CustomScreenCaptureWriterState {}

#[derive(Clone)]
struct CustomScreenCaptureOutputHandler {
    app: AppHandle,
    writer: CustomScreenCaptureWriter,
    stream_generation: u64,
    active_stream_generation: Arc<AtomicU64>,
    callback_admission: Arc<RwLock<()>>,
    clip_sink: Arc<Mutex<Option<ClipSinkSlot>>>,
    recording_enabled: Arc<AtomicBool>,
    mic_ready: Option<Arc<AtomicBool>>,
    /// Hands mic buffers to the meter's worker thread (see `spawn_mic_meter`).
    mic_meter: Arc<MicMeterQueue>,
    watch: Arc<CaptureWatch>,
}

pub(crate) struct ClipSinkSlot {
    writer: CustomScreenCaptureWriter,
    gate: Arc<ClipSinkGate>,
}

fn install_only_slot<T>(slot: &mut Option<T>, value: T) -> Result<(), String> {
    if slot.is_some() {
        return Err("a Clip sink is already attached to this capture producer".into());
    }
    *slot = Some(value);
    Ok(())
}

#[derive(Clone, Copy, PartialEq, Eq)]
#[repr(u8)]
enum ClipSinkState {
    Prepared = 0,
    Active = 1,
    Paused = 2,
    Closed = 3,
}

struct ClipSinkGate {
    state: AtomicU64,
    activated_at: Mutex<Option<Instant>>,
    paused_at: Mutex<Option<Instant>>,
    paused_total: Mutex<Duration>,
    logical_end: Mutex<Option<Instant>>,
}

impl ClipSinkGate {
    fn new() -> Self {
        Self {
            state: AtomicU64::new(ClipSinkState::Prepared as u64),
            activated_at: Mutex::new(None),
            paused_at: Mutex::new(None),
            paused_total: Mutex::new(Duration::ZERO),
            logical_end: Mutex::new(None),
        }
    }

    fn state(&self) -> ClipSinkState {
        match self.state.load(Ordering::SeqCst) {
            1 => ClipSinkState::Active,
            2 => ClipSinkState::Paused,
            3 => ClipSinkState::Closed,
            _ => ClipSinkState::Prepared,
        }
    }

    fn accepts(&self) -> bool {
        self.state() == ClipSinkState::Active
    }

    fn media_duration_ms(&self) -> u64 {
        let started = self.activated_at.lock().ok().and_then(|value| *value);
        let Some(started) = started else {
            return 0;
        };
        let paused_total = self
            .paused_total
            .lock()
            .map(|value| *value)
            .unwrap_or_default();
        let current_pause = self
            .paused_at
            .lock()
            .ok()
            .and_then(|value| *value)
            .map(|value| value.elapsed())
            .unwrap_or_default();
        started
            .elapsed()
            .saturating_sub(paused_total)
            .saturating_sub(current_pause)
            .as_millis() as u64
    }
}

pub(crate) struct PreparedClipSink {
    slot: Arc<Mutex<Option<ClipSinkSlot>>>,
    writer: CustomScreenCaptureWriter,
    gate: Arc<ClipSinkGate>,
}

impl PreparedClipSink {
    pub(crate) fn activate(&self) -> Result<(), String> {
        let slot = self.slot.lock().map_err(|error| error.to_string())?;
        let installed = slot
            .as_ref()
            .is_some_and(|installed| Arc::ptr_eq(&installed.gate, &self.gate));
        if !installed || self.gate.state() != ClipSinkState::Prepared {
            return Err("Clip sink is not prepared".to_string());
        }
        *self
            .gate
            .activated_at
            .lock()
            .map_err(|error| error.to_string())? = Some(Instant::now());
        self.gate
            .state
            .store(ClipSinkState::Active as u64, Ordering::SeqCst);
        Ok(())
    }

    pub(crate) fn pause(&self) -> Result<(), String> {
        let _slot = self.slot.lock().map_err(|error| error.to_string())?;
        if self.gate.state() != ClipSinkState::Active {
            return Err("Clip sink is not active".into());
        }
        *self
            .gate
            .paused_at
            .lock()
            .map_err(|error| error.to_string())? = Some(Instant::now());
        self.gate
            .state
            .store(ClipSinkState::Paused as u64, Ordering::SeqCst);
        Ok(())
    }

    pub(crate) fn resume(&self) -> Result<(), String> {
        let _slot = self.slot.lock().map_err(|error| error.to_string())?;
        if self.gate.state() != ClipSinkState::Paused {
            return Err("Clip sink is no longer paused".into());
        }
        let paused_at = self
            .gate
            .paused_at
            .lock()
            .map_err(|e| e.to_string())?
            .take()
            .ok_or_else(|| "Clip sink is not paused".to_string())?;
        let paused_for = paused_at.elapsed();
        let mut paused_total = self
            .gate
            .paused_total
            .lock()
            .map_err(|error| error.to_string())?;
        *paused_total = paused_total.saturating_add(paused_for);
        self.writer
            .set_pause_offset(self.writer.pause_offset() + paused_for.as_secs_f64());
        self.gate
            .state
            .store(ClipSinkState::Active as u64, Ordering::SeqCst);
        Ok(())
    }

    pub(crate) fn deactivate(&self) {
        if let Ok(_slot) = self.slot.lock() {
            self.gate
                .state
                .store(ClipSinkState::Closed as u64, Ordering::SeqCst);
        }
        if let Ok(mut end) = self.gate.logical_end.lock() {
            *end = Some(Instant::now());
        }
    }

    pub(crate) fn duration_ms(&self) -> u64 {
        self.gate.media_duration_ms()
    }

    pub(crate) fn finalize(&self) -> Result<(), String> {
        self.deactivate();
        let result = self.writer.finish(true);
        self.remove();
        result
    }

    pub(crate) fn cancel(&self) {
        self.deactivate();
        let _ = self.writer.finish(false);
        self.remove();
    }

    fn remove(&self) {
        if let Ok(mut slot) = self.slot.lock() {
            let same_sink = slot
                .as_ref()
                .is_some_and(|installed| Arc::ptr_eq(&installed.gate, &self.gate));
            if same_sink {
                *slot = None;
            }
        }
    }
}

pub(crate) fn prepare_clip_sink(
    slot: Arc<Mutex<Option<ClipSinkSlot>>>,
    output_path: &Path,
    width: u32,
    height: u32,
    include_mic: bool,
    include_system_audio: bool,
    voice_cleanup_enabled: bool,
    frame_rate: u32,
) -> Result<PreparedClipSink, String> {
    let mut installed = slot.lock().map_err(|e| e.to_string())?;
    if installed.is_some() {
        return Err("a Clip sink is already attached to this capture producer".into());
    }
    let writer = CustomScreenCaptureWriter::new(
        output_path,
        width,
        height,
        include_system_audio,
        include_mic,
        live_audio_mixing_enabled(
            CustomWriterOutput::ClipHls,
            include_mic,
            include_system_audio,
        ),
        voice_cleanup_enabled,
        CustomWriterOutput::ClipHls,
        false,
        None,
        frame_rate,
    )?;
    let gate = Arc::new(ClipSinkGate::new());
    install_only_slot(
        &mut installed,
        ClipSinkSlot {
            writer: writer.clone(),
            gate: Arc::clone(&gate),
        },
    )?;
    drop(installed);
    Ok(PreparedClipSink { slot, writer, gate })
}

impl Clone for CustomScreenCaptureWriter {
    fn clone(&self) -> Self {
        Self {
            inner: Arc::clone(&self.inner),
            mixer: self.mixer.clone(),
            started: Arc::clone(&self.started),
            session_start_bits: Arc::clone(&self.session_start_bits),
            first_video_append_bits: Arc::clone(&self.first_video_append_bits),
            appends_closed: Arc::clone(&self.appends_closed),
            dropped_samples: Arc::clone(&self.dropped_samples),
            pause_offset_bits: Arc::clone(&self.pause_offset_bits),
            audio_producer: self.audio_producer.clone(),
            audio_sidecars: self.audio_sidecars.clone(),
            applies_mic_auto_gain: self.applies_mic_auto_gain,
            mixes_system_audio: self.mixes_system_audio,
            meter_id: self.meter_id,
            mic_meter_snapshot: Arc::clone(&self.mic_meter_snapshot),
            rich_audio: Arc::clone(&self.rich_audio),
        }
    }
}

impl CustomScreenCaptureOutputHandler {
    fn replacement_stream(&self) -> Self {
        let _admission = self
            .callback_admission
            .write()
            .unwrap_or_else(|error| error.into_inner());
        let stream_generation = self.active_stream_generation.fetch_add(1, Ordering::SeqCst) + 1;
        Self {
            app: self.app.clone(),
            writer: self.writer.clone(),
            stream_generation,
            active_stream_generation: Arc::clone(&self.active_stream_generation),
            callback_admission: Arc::clone(&self.callback_admission),
            clip_sink: Arc::clone(&self.clip_sink),
            recording_enabled: Arc::clone(&self.recording_enabled),
            mic_ready: self.mic_ready.clone(),
            mic_meter: Arc::clone(&self.mic_meter),
            watch: Arc::clone(&self.watch),
        }
    }

    fn invalidate_stream(&self) {
        let _admission = self
            .callback_admission
            .write()
            .unwrap_or_else(|error| error.into_inner());
        self.active_stream_generation.fetch_add(1, Ordering::SeqCst);
    }

    fn is_current(&self) -> bool {
        stream_generation_is_current(
            self.active_stream_generation.load(Ordering::SeqCst),
            self.stream_generation,
        )
    }

    /// The writers that just pushed this mic buffer into a mixer that
    /// denoises and boosts it, with the timeline taken under that push's lock:
    /// the main writer first, then a live Clip sink.
    fn mic_meter_sources(&self, pts_seconds: f64) -> Vec<MicMeterSource> {
        let mut sources = Vec::with_capacity(2);
        sources.extend(MicMeterSource::pushed(&self.writer, pts_seconds));
        if let Ok(slot) = self.clip_sink.lock() {
            if let Some(clip) = slot.as_ref() {
                sources.extend(MicMeterSource::pushed(&clip.writer, pts_seconds));
            }
        }
        sources
    }

    /// Queues the buffer for the meter's worker thread, after the writers'
    /// appends; the denoise and gain run off the capture thread. Without the
    /// worker, the bar gets the raw peak so it never goes quiet by mistake.
    fn emit_microphone_level(&self, samples: Vec<f32>, pts_seconds: f64) {
        if samples.is_empty() {
            return;
        }
        let job = MicMeterJob {
            samples,
            pts_seconds,
            sources: self.mic_meter_sources(pts_seconds),
            queued_at: Instant::now(),
        };
        if let Some(level) = self.mic_meter.send(job) {
            let _ = self.app.emit(
                "voice:audio-level",
                serde_json::json!({ "level": level, "source": "mic" }),
            );
        }
    }
}

fn stream_generation_is_current(active_generation: u64, sample_generation: u64) -> bool {
    active_generation == sample_generation
}

fn sample_pts_advances(previous: Option<f64>, current: f64) -> bool {
    previous.is_none_or(|last| current > last)
}

impl SCStreamOutputTrait for CustomScreenCaptureOutputHandler {
    fn did_output_sample_buffer(
        &self,
        sample_buffer: screencapturekit::cm::CMSampleBuffer,
        of_type: SCStreamOutputType,
    ) {
        let Ok(_admission) = self.callback_admission.read() else {
            return;
        };
        if !self.is_current() {
            return;
        }
        if matches!(of_type, SCStreamOutputType::Microphone) {
            if let Some(mic_ready) = &self.mic_ready {
                mic_ready.store(true, Ordering::Relaxed);
            }
        }
        if matches!(
            of_type,
            SCStreamOutputType::Audio | SCStreamOutputType::Microphone
        ) {
            let mut decoded_mic = None;
            let panic_result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                let _ = objc2::exception::catch(std::panic::AssertUnwindSafe(|| {
                    decoded_mic = self.writer.publish_audio_sample(&sample_buffer, of_type);
                }));
            }));
            if panic_result.is_err() {
                eprintln!("[mixer] panic while publishing shared {of_type:?} PCM");
            }
            self.append_to_writers(&sample_buffer, of_type);
            if matches!(of_type, SCStreamOutputType::Microphone) {
                if let Some((samples, pts_seconds)) = decoded_mic.take() {
                    self.emit_microphone_level(samples, pts_seconds);
                }
            }
            return;
        }
        self.append_to_writers(&sample_buffer, of_type);
    }
}

impl CustomScreenCaptureOutputHandler {
    fn append_to_writers(
        &self,
        sample_buffer: &screencapturekit::cm::CMSampleBuffer,
        of_type: SCStreamOutputType,
    ) {
        if !self.recording_enabled.load(Ordering::SeqCst) {
            return;
        }
        self.watch.note_activity();
        self.watch.note_sample(
            of_type,
            matches!(of_type, SCStreamOutputType::Screen) && sample_buffer.image_buffer().is_some(),
        );
        if self.writer.appends_closed.load(Ordering::SeqCst) {
            return;
        }
        if matches!(
            of_type,
            SCStreamOutputType::Audio | SCStreamOutputType::Microphone
        ) {
            let tapped = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                self.writer.rich_audio.offer(sample_buffer, of_type);
            }));
            if tapped.is_err() {
                eprintln!("[rich-tracks] panic while handing {of_type:?} to its track");
            }
        }
        if matches!(of_type, SCStreamOutputType::Screen) {
            use std::sync::atomic::AtomicU64;
            static SCREEN_SEEN: AtomicU64 = AtomicU64::new(0);
            static SCREEN_BUFFERLESS: AtomicU64 = AtomicU64::new(0);
            let seen = SCREEN_SEEN.fetch_add(1, Ordering::Relaxed) + 1;
            if sample_buffer.image_buffer().is_none() {
                let skipped = SCREEN_BUFFERLESS.fetch_add(1, Ordering::Relaxed) + 1;
                if skipped == 1 || skipped % 100 == 0 {
                    eprintln!(
                        "[mixer] screen frame without image buffer skipped ({skipped} so far, status={:?})",
                        sample_buffer.frame_status()
                    );
                }
                return;
            }
            if seen == 1 || seen % 512 == 0 {
                eprintln!(
                    "[mixer] screen frames delivered: seen={seen} bufferless={} status_now={:?}",
                    SCREEN_BUFFERLESS.load(Ordering::Relaxed),
                    sample_buffer.frame_status()
                );
            }
        }
        if let Ok(slot) = self.clip_sink.lock() {
            if let Some(clip) = slot.as_ref().filter(|clip| clip.gate.accepts()) {
                let _ = objc2::exception::catch(std::panic::AssertUnwindSafe(|| {
                    clip.writer.append_sample(sample_buffer, of_type);
                }));
            }
        }
        let panic_result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            let exc_result = objc2::exception::catch(std::panic::AssertUnwindSafe(|| {
                self.writer.append_sample(sample_buffer, of_type);
            }));
            if let Err(exc) = exc_result {
                let detail = describe_objc_exception(exc);
                eprintln!(
                    "[mixer] append_sample raised Objective-C exception for {of_type:?}: {detail}; cancelling capture"
                );
                self.writer.appends_closed.store(true, Ordering::SeqCst);
            }
        }));
        if panic_result.is_err() {
            eprintln!("[mixer] panic while appending {of_type:?} sample; cancelling capture");
            self.writer.appends_closed.store(true, Ordering::SeqCst);
        }
    }
}

impl CustomScreenCaptureWriter {
    fn new(
        output_path: &Path,
        width: u32,
        height: u32,
        capture_system_audio: bool,
        include_audio: bool,
        mix_live: bool,
        voice_cleanup_enabled: bool,
        output: CustomWriterOutput,
        live_upload_enabled: bool,
        audio_producer: Option<crate::capture_audio_bus::AudioProducer>,
        frame_rate: u32,
    ) -> Result<Self, String> {
        use objc2::msg_send;
        use objc2::runtime::AnyObject;

        #[link(name = "AVFoundation", kind = "framework")]
        extern "C" {
            static AVFileTypeMPEG4: *const AnyObject;
            static AVMediaTypeVideo: *const AnyObject;
            static AVFileTypeProfileMPEG4AppleHLS: *const AnyObject;
            static AVFileTypeProfileMPEG4CMAFCompliant: *const AnyObject;
        }
        #[link(name = "UniformTypeIdentifiers", kind = "framework")]
        extern "C" {}

        let segmented = segmented_output_enabled(output, live_upload_enabled);
        unsafe {
            let writer_cls = av_class_named("AVAssetWriter")
                .ok_or_else(|| "AVAssetWriter missing".to_string())?;

            let (writer, segment_sink, segment_delegate) = if segmented {
                let ident = av_ns_string_from("public.mpeg-4")
                    .ok_or_else(|| "NSString for UTType failed".to_string())?;
                let ut_cls =
                    av_class_named("UTType").ok_or_else(|| "UTType missing".to_string())?;
                let ut: *mut AnyObject = msg_send![ut_cls, typeWithIdentifier: &*ident];
                if ut.is_null() {
                    return Err("UTType public.mpeg-4 unavailable".into());
                }
                let allocated: *mut AnyObject = msg_send![writer_cls, alloc];
                let writer_raw: *mut AnyObject = msg_send![allocated, initWithContentType: ut];
                if writer_raw.is_null() {
                    if !allocated.is_null() {
                        let _ = objc2::rc::Retained::from_raw(allocated);
                    }
                    return Err("AVAssetWriter initWithContentType failed".into());
                }
                let writer = objc2::rc::Retained::from_raw(writer_raw)
                    .ok_or_else(|| "AVAssetWriter retain failed".to_string())?;

                let interval = ObjcCMTime {
                    value: OUTPUT_SEGMENT_INTERVAL_SECONDS,
                    timescale: 1,
                    flags: 1,
                    epoch: 0,
                };
                let _: () = msg_send![&*writer, setPreferredOutputSegmentInterval: interval];
                let output_profile = if output.preserves_separate_audio() {
                    AVFileTypeProfileMPEG4CMAFCompliant
                } else {
                    AVFileTypeProfileMPEG4AppleHLS
                };
                let _: () = msg_send![
                    &*writer,
                    setOutputFileTypeProfile: output_profile
                ];

                let sink = SegmentSink::create(output_path)?;
                let delegate = SegmentWriterDelegate::new(Arc::clone(&sink));
                let _: () = msg_send![&*writer, setDelegate: &*delegate];
                (writer, Some(sink), Some(delegate))
            } else {
                let url = av_file_url(output_path).ok_or_else(|| {
                    format!("could not build output URL for {}", output_path.display())
                })?;
                let allocated: *mut AnyObject = msg_send![writer_cls, alloc];
                let mut err_ptr: *mut AnyObject = std::ptr::null_mut();
                let writer_raw: *mut AnyObject = msg_send![
                    allocated,
                    initWithURL: &*url,
                    fileType: AVFileTypeMPEG4,
                    error: &mut err_ptr
                ];
                if writer_raw.is_null() {
                    let detail = av_error_suffix(err_ptr);
                    if !allocated.is_null() {
                        let _ = objc2::rc::Retained::from_raw(allocated);
                    }
                    return Err(format!("AVAssetWriter init failed{detail}"));
                }
                let writer = objc2::rc::Retained::from_raw(writer_raw)
                    .ok_or_else(|| "AVAssetWriter retain failed".to_string())?;
                let _: () = msg_send![&*writer, setShouldOptimizeForNetworkUse: true];
                (writer, None, None)
            };
            let input_cls = av_class_named("AVAssetWriterInput")
                .ok_or_else(|| "AVAssetWriterInput missing".to_string())?;
            let video_settings = av_video_output_settings(width, height, frame_rate)?;
            let video_raw: *mut AnyObject = msg_send![
                input_cls,
                assetWriterInputWithMediaType: AVMediaTypeVideo,
                outputSettings: &*video_settings
            ];
            if video_raw.is_null() {
                return Err("AVAssetWriterInput video allocation failed".into());
            }
            let video_input = objc2::rc::Retained::retain(video_raw)
                .ok_or_else(|| "AVAssetWriterInput video retain failed".to_string())?;
            let _: () = msg_send![&*video_input, setExpectsMediaDataInRealTime: true];
            let can_add_video: bool = msg_send![&*writer, canAddInput: &*video_input];
            if !can_add_video {
                return Err("AVAssetWriter cannot add video input".into());
            }
            let _: () = msg_send![&*writer, addInput: &*video_input];

            let sidecar_sources = crate::capture_audio_bus::AudioSources::new(
                include_audio && output.preserves_separate_audio(),
                capture_system_audio && output.preserves_separate_audio(),
            );
            let audio_sidecars = (sidecar_sources.microphone || sidecar_sources.system)
                .then(|| AudioSidecarManager::create(output_path, sidecar_sources))
                .transpose()?;

            let (system_audio_input, mic_audio_input, mixed_audio_input, mixer) = if mix_live {
                let mixed = av_make_audio_writer_input(input_cls, &writer)?;
                (
                    None,
                    None,
                    Some(mixed),
                    Some(LiveAudioMixer::new(
                        segmented,
                        include_audio,
                        capture_system_audio,
                        voice_cleanup_enabled,
                    )?),
                )
            } else {
                let system_audio_input =
                    if capture_system_audio && !output.preserves_separate_audio() {
                        Some(av_make_audio_writer_input(input_cls, &writer)?)
                    } else {
                        None
                    };
                let mic_audio_input = if include_audio && !output.preserves_separate_audio() {
                    Some(av_make_audio_writer_input(input_cls, &writer)?)
                } else {
                    None
                };
                (system_audio_input, mic_audio_input, None, None)
            };

            Ok(Self {
                inner: Arc::new(Mutex::new(CustomScreenCaptureWriterState {
                    writer,
                    video_input,
                    system_audio_input,
                    mic_audio_input,
                    mixed_audio_input,
                    segmented,
                    segment_sink,
                    segment_delegate,
                    session_start_time: None,
                    video_frames_past_first_segment: 0,
                    video_frames_accepted_past_first_segment: 0,
                    first_fragment_closing_frame_at: None,
                    awaiting_first_fragment: false,
                    finished: false,
                    failed: None,
                    append_stats: std::collections::HashMap::new(),
                })),
                mixer: mixer.map(|m| Arc::new(Mutex::new(m))),
                started: Arc::new(AtomicBool::new(false)),
                session_start_bits: Arc::new(AtomicU64::new(f64::NAN.to_bits())),
                first_video_append_bits: Arc::new(AtomicU64::new(f64::NAN.to_bits())),
                appends_closed: Arc::new(AtomicBool::new(false)),
                dropped_samples: Arc::new(AtomicU64::new(0)),
                pause_offset_bits: Arc::new(AtomicU64::new(0.0_f64.to_bits())),
                audio_producer,
                audio_sidecars,
                applies_mic_auto_gain: mix_live && include_audio && voice_cleanup_enabled,
                mixes_system_audio: mix_live && capture_system_audio,
                meter_id: NEXT_WRITER_METER_ID.fetch_add(1, Ordering::Relaxed),
                mic_meter_snapshot: Arc::new(Mutex::new(None)),
                rich_audio: Arc::default(),
            })
        }
    }

    fn publish_audio_sample(
        &self,
        sample: &screencapturekit::cm::CMSampleBuffer,
        of_type: SCStreamOutputType,
    ) -> Option<(Vec<f32>, f64)> {
        if self.audio_producer.is_none() && self.audio_sidecars.is_none() {
            return None;
        }
        let label = match of_type {
            SCStreamOutputType::Audio => "shared-system",
            SCStreamOutputType::Microphone => "shared-mic",
            _ => return None,
        };
        let Some((interleaved, pts_seconds)) = extract_interleaved_stereo(sample, label) else {
            return None;
        };
        let mono: Vec<f32> = interleaved
            .chunks_exact(2)
            .map(|channels| (channels[0] + channels[1]) * 0.5)
            .collect();
        if let Some(sidecars) = self.audio_sidecars.as_ref() {
            let session_start_seconds =
                f64::from_bits(self.session_start_bits.load(Ordering::SeqCst));
            if !session_start_seconds.is_nan() {
                sidecars.append(
                    matches!(of_type, SCStreamOutputType::Microphone),
                    &mono,
                    AUDIO_OUTPUT_SAMPLE_RATE as f64,
                    pts_seconds,
                    session_start_seconds,
                );
            }
        }
        let Some(producer) = self.audio_producer.as_ref() else {
            return Some((mono, pts_seconds));
        };
        match of_type {
            SCStreamOutputType::Audio => {
                producer.publish_system(&mono, AUDIO_OUTPUT_SAMPLE_RATE as f64)
            }
            SCStreamOutputType::Microphone => {
                producer.publish_microphone(&mono, AUDIO_OUTPUT_SAMPLE_RATE as f64)
            }
            _ => {}
        }
        Some((mono, pts_seconds))
    }

    pub(super) fn segmented(&self) -> bool {
        self.inner.lock().map(|g| g.segmented).unwrap_or(false)
    }

    pub(crate) fn request_fragment_fence(
        &self,
        next_path: PathBuf,
    ) -> Result<SegmentFence, String> {
        let guard = self.inner.lock().map_err(|e| e.to_string())?;
        if guard.finished || guard.failed.is_some() {
            return Err("fragment fences require an active custom capture writer".into());
        }
        let sink = guard
            .segment_sink
            .clone()
            .ok_or_else(|| "fragment fences require segmented custom capture".to_string())?;
        if let Some(sidecars) = self.audio_sidecars.as_ref() {
            sidecars.begin_fence()?;
        }
        let mut fence = match sink.fence(next_path.clone()) {
            Ok(fence) => fence,
            Err(error) => {
                if let Some(sidecars) = self.audio_sidecars.as_ref() {
                    sidecars.cancel_fence();
                }
                return Err(error);
            }
        };
        if let Some(sidecars) = self.audio_sidecars.as_ref() {
            fence.audio_sidecars = Some((Arc::clone(sidecars), next_path));
        }
        Ok(fence)
    }

    pub(super) fn is_started(&self) -> bool {
        self.started.load(Ordering::SeqCst)
    }

    /// The host time of the first video frame the writer accepted, once one
    /// has been appended; a started session alone may still drop that frame.
    pub(super) fn first_video_appended_host_secs(&self) -> Option<f64> {
        let secs = f64::from_bits(self.first_video_append_bits.load(Ordering::SeqCst));
        (!secs.is_nan()).then_some(secs)
    }

    fn note_video_appended(&self, host_secs: Option<f64>) {
        let Some(secs) = host_secs.filter(|secs| secs.is_finite()) else {
            return;
        };
        let _ = self.first_video_append_bits.compare_exchange(
            f64::NAN.to_bits(),
            secs.to_bits(),
            Ordering::SeqCst,
            Ordering::SeqCst,
        );
    }

    fn segment_progress(&self) -> SegmentProgress {
        self.inner
            .lock()
            .ok()
            .and_then(|guard| guard.segment_sink.as_ref().map(|sink| sink.progress()))
            .unwrap_or_default()
    }

    fn video_frames_past_first_segment(&self) -> u64 {
        self.inner
            .lock()
            .map(|guard| guard.video_frames_past_first_segment)
            .unwrap_or_default()
    }

    fn first_fragment_closing_frame_at(&self) -> Option<Instant> {
        self.inner
            .lock()
            .ok()
            .and_then(|guard| guard.first_fragment_closing_frame_at)
    }

    fn segment_failure(&self) -> Option<String> {
        let Ok(guard) = self.inner.lock() else {
            return Some("writer state lock poisoned".to_string());
        };
        guard.segment_sink.as_ref().and_then(|sink| sink.failure())
    }

    // Startup accepted the capture before its first fragment, so the watchdog
    // keeps holding the writer to the first-fragment rule until it arrives.
    fn await_first_fragment_after_startup(&self) {
        if let Ok(mut guard) = self.inner.lock() {
            guard.awaiting_first_fragment = true;
        }
    }

    // Why the watchdog should finalize a capture whose appends are still open: a
    // failed segment write discards every later fragment, and a first fragment
    // overdue after a still-screen start means the writer is stuck.
    fn output_failure_after_startup(&self) -> Option<String> {
        if let Some(error) = self.segment_failure() {
            return Some(format!("segment output failed: {error}"));
        }
        let Ok(mut guard) = self.inner.lock() else {
            return Some("writer state lock poisoned".to_string());
        };
        if !guard.awaiting_first_fragment {
            return None;
        }
        let progress = guard
            .segment_sink
            .as_ref()
            .map(|sink| sink.progress())
            .unwrap_or_default();
        if progress.has_media() {
            guard.awaiting_first_fragment = false;
            return None;
        }
        let frames = guard.video_frames_past_first_segment;
        let closing_frame_age = guard.first_fragment_closing_frame_at.map(|at| at.elapsed());
        if first_fragment_awaits_screen_changes(frames, closing_frame_age) {
            return None;
        }
        Some(format!(
            "first media fragment overdue after startup ({frames} video frame(s) offered after the first segment boundary, closing frame {})",
            describe_closing_frame(closing_frame_age)
        ))
    }

    pub(super) fn failure(&self) -> Option<String> {
        self.inner
            .lock()
            .ok()
            .and_then(|guard| guard.failed.clone())
    }

    fn append_stats_summary(&self) -> String {
        let Ok(guard) = self.inner.lock() else {
            return "append stats unavailable (writer lock poisoned)".to_string();
        };
        if guard.append_stats.is_empty() {
            return "no samples appended on any track".to_string();
        }
        let mut tracks: Vec<_> = guard.append_stats.iter().collect();
        tracks.sort_by_key(|(track, _)| **track);
        tracks
            .iter()
            .map(|(track, stats)| {
                format!(
                    "{track}: appended={} last_pts={} regressions={}",
                    stats.appended,
                    stats
                        .last_pts_seconds
                        .map(|v| format!("{v:.6}s"))
                        .unwrap_or_else(|| "none".to_string()),
                    stats.pts_regressions
                )
            })
            .collect::<Vec<_>>()
            .join(" | ")
    }

    pub(super) fn pause_offset(&self) -> f64 {
        f64::from_bits(self.pause_offset_bits.load(Ordering::SeqCst))
    }

    pub(super) fn set_pause_offset(&self, seconds: f64) {
        self.pause_offset_bits
            .store(seconds.max(0.0).to_bits(), Ordering::SeqCst);
    }

    /// The first frame's host time and the pause offset, shared so rich
    /// recording tracks time their events the way frames are timed.
    pub(super) fn recording_clock_bits(&self) -> (Arc<AtomicU64>, Arc<AtomicU64>) {
        (
            Arc::clone(&self.session_start_bits),
            Arc::clone(&self.pause_offset_bits),
        )
    }

    /// Where the stream's audio goes for a rich recording's mic and system
    /// sound tracks.
    pub(super) fn rich_audio_taps(&self) -> Arc<RichAudioTaps> {
        Arc::clone(&self.rich_audio)
    }

    fn append_sample(
        &self,
        sample: &screencapturekit::cm::CMSampleBuffer,
        of_type: SCStreamOutputType,
    ) {
        if self.mixer.is_some()
            && matches!(
                of_type,
                SCStreamOutputType::Audio | SCStreamOutputType::Microphone
            )
        {
            self.append_mixed_audio(sample, of_type);
            return;
        }

        let Ok(mut guard) = self.inner.lock() else {
            return;
        };
        if guard.finished || guard.failed.is_some() {
            return;
        }
        let (input, track) = match of_type {
            SCStreamOutputType::Screen => (Some(guard.video_input.clone()), track_labels::VIDEO),
            SCStreamOutputType::Audio => {
                (guard.system_audio_input.clone(), track_labels::SYSTEM_AUDIO)
            }
            SCStreamOutputType::Microphone => {
                (guard.mic_audio_input.clone(), track_labels::MIC_AUDIO)
            }
        };
        let Some(input) = input else {
            return;
        };
        let timing = match sample.sample_timing_info(0) {
            Ok(timing) if timing.presentation_time_stamp.is_valid() => timing,
            _ => return,
        };
        let source_pts = timing.presentation_time_stamp.as_seconds();

        unsafe {
            if !self.ensure_session_started(&mut guard, timing.presentation_time_stamp) {
                return;
            }
            if guard.segmented {
                let Some(base) = guard.session_start_time else {
                    return;
                };
                let pause_offset = self.pause_offset();
                match retimed_sample_copy(sample, &timing, base, pause_offset) {
                    Ok(copy) => {
                        let rebased_pts = copy
                            .sample_timing_info(0)
                            .ok()
                            .and_then(|t| t.presentation_time_stamp.as_seconds());
                        let past_first_segment = track == track_labels::VIDEO
                            && rebased_pts
                                .is_some_and(|pts| pts >= OUTPUT_SEGMENT_INTERVAL_SECONDS as f64);
                        if past_first_segment {
                            guard.video_frames_past_first_segment += 1;
                        }
                        let accepted = self.append_sample_ptr(
                            &mut guard,
                            &input,
                            copy.as_ptr(),
                            track,
                            rebased_pts,
                        );
                        if accepted && track == track_labels::VIDEO {
                            self.note_video_appended(source_pts);
                        }
                        if past_first_segment && accepted {
                            guard.video_frames_accepted_past_first_segment += 1;
                            if guard.video_frames_accepted_past_first_segment
                                == FIRST_FRAGMENT_CLOSING_FRAMES
                            {
                                guard.first_fragment_closing_frame_at = Some(Instant::now());
                            }
                        }
                    }
                    Err(err) => {
                        drop(guard);
                        self.fail(format!("sample retime failed on {track}: {err}"));
                    }
                }
            } else if self.append_sample_ptr(&mut guard, &input, sample.as_ptr(), track, source_pts)
                && track == track_labels::VIDEO
            {
                self.note_video_appended(source_pts);
            }
        }
    }

    fn append_mixed_audio(
        &self,
        sample: &screencapturekit::cm::CMSampleBuffer,
        of_type: SCStreamOutputType,
    ) {
        let (source, label) = match of_type {
            SCStreamOutputType::Audio => (MixSource::System, "system"),
            SCStreamOutputType::Microphone => (MixSource::Mic, "mic"),
            _ => return,
        };
        let Some((interleaved, pts_seconds)) = extract_interleaved_stereo(sample, label) else {
            return;
        };

        let Some(mixer) = self.mixer.as_ref() else {
            return;
        };
        let Ok(mut mixer_guard) = mixer.lock() else {
            return;
        };
        mixer_guard.set_pause_offset(self.pause_offset());
        let started = self.started.load(Ordering::SeqCst);
        let session_start_seconds = started
            .then(|| f64::from_bits(self.session_start_bits.load(Ordering::SeqCst)))
            .filter(|start| !start.is_nan());
        let meter_snapshot =
            mixer_guard.push_and_floor(source, &interleaved, pts_seconds, session_start_seconds);
        if let Some(meter_snapshot) = meter_snapshot {
            if let Ok(mut snapshot) = self.mic_meter_snapshot.lock() {
                *snapshot = Some(meter_snapshot);
            }
        }
        if !started {
            return;
        }
        let emitted = match mixer_guard.drain_ready(false) {
            Ok(buffers) => buffers,
            Err(err) => {
                drop(mixer_guard);
                self.fail(err);
                return;
            }
        };
        if emitted.is_empty() {
            return;
        }

        let Ok(mut guard) = self.inner.lock() else {
            return;
        };
        if guard.finished || guard.failed.is_some() {
            return;
        }
        let Some(input) = guard.mixed_audio_input.clone() else {
            return;
        };
        for buffer in &emitted {
            let pts = buffer
                .sample_timing_info(0)
                .ok()
                .and_then(|t| t.presentation_time_stamp.as_seconds());
            unsafe {
                self.append_sample_ptr(
                    &mut guard,
                    &input,
                    buffer.as_ptr(),
                    track_labels::MIXED_AUDIO,
                    pts,
                );
            }
            if guard.failed.is_some() {
                break;
            }
        }
    }

    fn fail(&self, err: String) {
        self.appends_closed.store(true, Ordering::SeqCst);
        if let Ok(mut guard) = self.inner.lock() {
            if guard.failed.is_none() {
                guard.failed = Some(err);
            }
        }
    }

    unsafe fn ensure_session_started(
        &self,
        guard: &mut CustomScreenCaptureWriterState,
        pts: screencapturekit::cm::CMTime,
    ) -> bool {
        use objc2::msg_send;

        if self.started.load(Ordering::SeqCst) {
            return true;
        }
        let writer_ptr = &*guard.writer as *const objc2::runtime::AnyObject;
        let segmented = guard.segmented;
        let start = if segmented {
            ObjcCMTime {
                value: 0,
                timescale: pts.timescale.max(1),
                flags: 1,
                epoch: 0,
            }
        } else {
            ObjcCMTime::from(pts)
        };
        let outcome = objc2::exception::catch(std::panic::AssertUnwindSafe(|| unsafe {
            if segmented {
                let _: () = msg_send![&*writer_ptr, setInitialSegmentStartTime: start];
            }
            let ok: bool = msg_send![&*writer_ptr, startWriting];
            if !ok {
                return false;
            }
            let _: () = msg_send![&*writer_ptr, startSessionAtSourceTime: start];
            true
        }));
        match outcome {
            Ok(true) => {
                guard.session_start_time = Some((pts.value, pts.timescale.max(1)));
                if let Some(secs) = pts.as_seconds() {
                    self.session_start_bits
                        .store(secs.to_bits(), Ordering::SeqCst);
                }
                self.started.store(true, Ordering::SeqCst);
                crate::logfile::diagnostic("[capture-health] AVAssetWriter session started");
                true
            }
            Ok(false) => {
                self.appends_closed.store(true, Ordering::SeqCst);
                let error = format!(
                    "AVAssetWriter startWriting failed{}",
                    av_writer_error_suffix(&guard.writer)
                );
                crate::logfile::diagnostic(&format!(
                    "[capture-health] {error} (segmented={segmented})"
                ));
                guard.failed = Some(error);
                false
            }
            Err(exc) => {
                self.appends_closed.store(true, Ordering::SeqCst);
                let detail = describe_objc_exception(exc);
                eprintln!("[mixer] startWriting raised Objective-C exception: {detail}");
                let error = format!("AVAssetWriter startWriting raised: {detail}");
                crate::logfile::diagnostic(&format!(
                    "[capture-health] {error} (segmented={segmented})"
                ));
                guard.failed = Some(error);
                false
            }
        }
    }

    unsafe fn append_sample_ptr(
        &self,
        guard: &mut CustomScreenCaptureWriterState,
        input: &objc2::rc::Retained<objc2::runtime::AnyObject>,
        sample_ptr: *mut std::ffi::c_void,
        track: &'static str,
        pts_seconds: Option<f64>,
    ) -> bool {
        use objc2::msg_send;

        let ready: bool = msg_send![&**input, isReadyForMoreMediaData];
        if !ready {
            let dropped = self.dropped_samples.fetch_add(1, Ordering::Relaxed) + 1;
            if dropped == 1 || dropped % 100 == 0 {
                eprintln!(
                    "[mixer] writer input not ready on {track}; dropped {dropped} sample(s) so far"
                );
            }
            return false;
        }
        let stats = guard.append_stats.entry(track).or_default();
        let previous_pts = stats.last_pts_seconds;
        if let Some(pts) = pts_seconds {
            if !sample_pts_advances(previous_pts, pts) {
                stats.pts_regressions += 1;
                let regressions = stats.pts_regressions;
                if regressions == 1 || regressions % 100 == 0 {
                    crate::logfile::diagnostic(&format!(
                        "[capture-health] dropped {track} sample with non-advancing PTS: {:.6}s after {:.6}s ({regressions} so far)",
                        pts,
                        previous_pts.unwrap_or(f64::NAN)
                    ));
                }
                return false;
            }
            stats.last_pts_seconds = Some(pts);
        }
        let appended_before = stats.appended;
        stats.appended += 1;
        let pts_report = |outcome: &str| {
            format!(
                "AVAssetWriter appendSampleBuffer {outcome} on {track} (pts={}, previous={}, appended={appended_before})",
                pts_seconds
                    .map(|v| format!("{v:.6}s"))
                    .unwrap_or_else(|| "unknown".to_string()),
                previous_pts
                    .map(|v| format!("{v:.6}s"))
                    .unwrap_or_else(|| "none".to_string()),
            )
        };
        let input_ptr = &**input as *const objc2::runtime::AnyObject;
        let outcome = objc2::exception::catch(std::panic::AssertUnwindSafe(|| unsafe {
            let appended: bool = msg_send![&*input_ptr, appendSampleBuffer: sample_ptr];
            appended
        }));
        match outcome {
            Ok(true) => true,
            Ok(false) => {
                self.appends_closed.store(true, Ordering::SeqCst);
                guard.failed = Some(format!(
                    "{}{}",
                    pts_report("failed"),
                    av_writer_error_suffix(&guard.writer)
                ));
                false
            }
            Err(exc) => {
                self.appends_closed.store(true, Ordering::SeqCst);
                let detail = describe_objc_exception(exc);
                eprintln!(
                    "[mixer] appendSampleBuffer raised Objective-C exception on {track}: {detail}"
                );
                guard.failed = Some(format!("{}: {detail}", pts_report("raised")));
                false
            }
        }
    }

    pub(super) fn finish(&self, wait_for_finalize: bool) -> Result<(), String> {
        if let Some(producer) = self.audio_producer.as_ref() {
            producer.deactivate();
        }
        if let Some(sidecars) = self.audio_sidecars.as_ref() {
            sidecars.finish()?;
        }
        self.appends_closed.store(true, Ordering::SeqCst);
        let dropped = self.dropped_samples.load(Ordering::Relaxed);
        eprintln!(
            "[mixer] writer finish requested (wait={wait_for_finalize}, dropped_samples={dropped})"
        );

        if let Some(mixer) = self.mixer.as_ref() {
            if self.started.load(Ordering::SeqCst) {
                let mut mixer_guard = mixer.lock().map_err(|e| e.to_string())?;
                let start_secs = f64::from_bits(self.session_start_bits.load(Ordering::SeqCst));
                if !start_secs.is_nan() {
                    mixer_guard.set_min_start(start_secs);
                }
                let emitted = mixer_guard.drain_ready(true);
                let mut guard = self.inner.lock().map_err(|e| e.to_string())?;
                if !guard.finished && guard.failed.is_none() {
                    match emitted {
                        Ok(buffers) => {
                            if let Some(input) = guard.mixed_audio_input.clone() {
                                for buffer in &buffers {
                                    let pts = buffer
                                        .sample_timing_info(0)
                                        .ok()
                                        .and_then(|t| t.presentation_time_stamp.as_seconds());
                                    unsafe {
                                        self.append_sample_ptr(
                                            &mut guard,
                                            &input,
                                            buffer.as_ptr(),
                                            track_labels::MIXED_AUDIO,
                                            pts,
                                        );
                                    }
                                    if guard.failed.is_some() {
                                        break;
                                    }
                                }
                            }
                        }
                        Err(err) => {
                            guard.failed = Some(err);
                        }
                    }
                }
            }
        }

        let (
            writer,
            video_input,
            system_audio_input,
            mic_audio_input,
            mixed_audio_input,
            segment_sink,
            started,
            failed,
        ) = {
            let mut guard = self.inner.lock().map_err(|e| e.to_string())?;
            if guard.finished {
                return guard.failed.clone().map_or(Ok(()), Err);
            }
            guard.finished = true;
            (
                guard.writer.clone(),
                guard.video_input.clone(),
                guard.system_audio_input.clone(),
                guard.mic_audio_input.clone(),
                guard.mixed_audio_input.clone(),
                guard.segment_sink.clone(),
                self.started.load(Ordering::SeqCst),
                guard.failed.clone(),
            )
        };
        if let Some(err) = failed {
            if let Some(sink) = segment_sink.as_ref() {
                sink.cancel_pending("fragment fence cancelled because writer finalization failed");
            }
            return Err(err);
        }
        unsafe {
            use block2::RcBlock;
            use objc2::msg_send;
            use std::sync::mpsc;
            use std::time::Duration as StdDuration;

            if !started {
                let _: () = msg_send![&*writer, cancelWriting];
                if let Some(sink) = segment_sink.as_ref() {
                    sink.cancel_pending(
                        "fragment fence cancelled because writer received no samples",
                    );
                }
                return Err("AVAssetWriter received no samples".into());
            }
            let _: () = msg_send![&*video_input, markAsFinished];
            if let Some(input) = system_audio_input.as_ref() {
                let _: () = msg_send![&**input, markAsFinished];
            }
            if let Some(input) = mic_audio_input.as_ref() {
                let _: () = msg_send![&**input, markAsFinished];
            }
            if let Some(input) = mixed_audio_input.as_ref() {
                let _: () = msg_send![&**input, markAsFinished];
            }

            let (tx, rx) = mpsc::sync_channel::<()>(1);
            let block = RcBlock::new(move || {
                let _ = tx.send(());
            });
            let _: () = msg_send![&*writer, finishWritingWithCompletionHandler: &*block];
            if wait_for_finalize && rx.recv_timeout(StdDuration::from_secs(15)).is_err() {
                let _: () = msg_send![&*writer, cancelWriting];
                if let Some(sink) = segment_sink.as_ref() {
                    sink.cancel_pending(
                        "fragment fence cancelled because writer finalization timed out",
                    );
                }
                return Err("AVAssetWriter finalize timed out".into());
            }
            if wait_for_finalize {
                let status: i64 = msg_send![&*writer, status];
                if status != AV_WRITER_STATUS_COMPLETED {
                    if let Some(sink) = segment_sink.as_ref() {
                        sink.cancel_pending(
                            "fragment fence cancelled because writer finalization failed",
                        );
                    }
                    return Err(format!(
                        "AVAssetWriter finalize failed (status={status}{})",
                        av_writer_error_suffix(&writer)
                    ));
                }
            }
        }
        if let Some(sink) = segment_sink.as_ref() {
            if let Some(err) = sink.failure() {
                sink.cancel_pending("fragment fence cancelled because segment output failed");
                return Err(err);
            }
            sink.cancel_pending(
                "fragment fence reached writer finalization before a media boundary",
            );
        }
        eprintln!("[mixer] writer finish completed (wait={wait_for_finalize})");
        Ok(())
    }
}

const MIX_CHUNK_FRAMES: i64 = 4096;
const MIX_STALL_TIMEOUT: Duration = Duration::from_millis(250);
const MIX_SOURCE_GRACE: Duration = Duration::from_millis(2000);
const AUDIO_FORMAT_LPCM: u32 = 0x6C70_636D; // 'lpcm'
const AUDIO_FORMAT_FLAGS_FLOAT_PACKED: u32 = 1 | 8; // float + packed, interleaved, little-endian

const MIC_AGC_TARGET_RMS: f32 = 0.1;
const MIC_AGC_MIN_GAIN: f32 = 1.0;
const MIC_AGC_MAX_GAIN: f32 = 8.0; // +18 dB
const MIC_AGC_NOISE_FLOOR_RMS: f32 = 0.001;
const MIC_AGC_ENVELOPE_SECONDS: f32 = 0.15;
const MIC_AGC_DUCK_SECONDS: f32 = 0.08;
const MIC_AGC_BOOST_SECONDS: f32 = 1.5;
const MIC_AGC_WARMUP_SECONDS: f32 = 0.2;
const MIC_AGC_CONVERGED_TOLERANCE: f32 = 0.05;
const MIX_LIMIT_CEILING: f32 = 0.891;
const MIX_LIMIT_RELEASE_SECONDS: f32 = 0.15;

fn one_pole_coefficient(tau_seconds: f32, sample_rate: i32) -> f32 {
    if tau_seconds <= 0.0 || sample_rate <= 0 {
        return 1.0;
    }
    -(-1.0 / (tau_seconds * sample_rate as f32)).exp_m1()
}

static NEXT_WRITER_METER_ID: AtomicU64 = AtomicU64::new(1);

/// Mic meter states kept for writers not saving right now (a paused Clip
/// sink, a main writer waiting to record), most recently used first.
const MIC_METER_MAX_WRITERS: usize = 4;

/// Zero samples the meter feeds its gain stage for one mixer stall at most.
/// After a few seconds of zeros the stage's envelope is gone and its gain
/// fixed, so more zeros would not change it.
const MIC_METER_MAX_GAP_FEED_SECONDS: i64 = 10;

/// Mic buffers the meter's queue holds (0.5 s of 10 ms buffers). If the
/// worker falls that far behind, newer buffers are dropped and the meter
/// starts over rather than catching up on old audio.
const MIC_METER_QUEUE_BUFFERS: usize = 50;

/// A level older than this when the worker gets to it is not sent: the bar
/// stamps levels on arrival, so a late one would describe old audio.
const MIC_METER_MAX_LEVEL_AGE: Duration = Duration::from_millis(200);

/// One mic buffer for the meter, with the writers that just saved it.
struct MicMeterJob {
    samples: Vec<f32>,
    pts_seconds: f64,
    sources: Vec<MicMeterSource>,
    queued_at: Instant,
}

/// The capture side of the mic meter: a bounded queue to the worker thread.
/// When the worker can't be reached (it failed to start or stopped), it
/// says so once in the capture-health log and falls back to the raw peak.
struct MicMeterQueue {
    sender: Option<std::sync::mpsc::SyncSender<MicMeterJob>>,
    /// Buffers dropped because the queue was full; the worker resets on them.
    dropped: Arc<AtomicU64>,
    unavailable_logged: AtomicBool,
    fallback_tick: AtomicU32,
}

impl MicMeterQueue {
    fn new(sender: Option<std::sync::mpsc::SyncSender<MicMeterJob>>) -> Self {
        Self {
            sender,
            dropped: Arc::new(AtomicU64::new(0)),
            unavailable_logged: AtomicBool::new(false),
            fallback_tick: AtomicU32::new(0),
        }
    }

    /// Queues `job`. Returns a level for the capture thread to send itself
    /// only when the worker is unavailable (the raw peak, every third buffer).
    fn send(&self, job: MicMeterJob) -> Option<f32> {
        use std::sync::mpsc::TrySendError;
        let Some(sender) = self.sender.as_ref() else {
            return self.fallback_level(&job.samples);
        };
        match sender.try_send(job) {
            Ok(()) => None,
            Err(TrySendError::Full(_)) => {
                self.dropped.fetch_add(1, Ordering::Relaxed);
                None
            }
            Err(TrySendError::Disconnected(job)) => self.fallback_level(&job.samples),
        }
    }

    fn fallback_level(&self, samples: &[f32]) -> Option<f32> {
        if !self.unavailable_logged.swap(true, Ordering::Relaxed) {
            crate::logfile::diagnostic(
                "[capture-health] mic meter worker unavailable; showing the raw mic level",
            );
        }
        let tick = self.fallback_tick.fetch_add(1, Ordering::Relaxed);
        (tick % 3 == 0).then(|| peak_level(samples))
    }
}

/// The worker side: runs every queued buffer through `MicMeter` in order,
/// starts over after dropped buffers (its mirrored state no longer matches),
/// and returns every third level that is still fresh.
struct MicMeterWorker {
    meter: MicMeter,
    dropped: Arc<AtomicU64>,
    tick: u32,
}

impl MicMeterWorker {
    fn new(dropped: Arc<AtomicU64>) -> Self {
        Self {
            meter: MicMeter::new(),
            dropped,
            tick: 0,
        }
    }

    fn handle(&mut self, job: &MicMeterJob, now: Instant) -> Option<f32> {
        if self.dropped.swap(0, Ordering::Relaxed) > 0 {
            self.meter = MicMeter::new();
        }
        let level = self
            .meter
            .level(&job.samples, job.pts_seconds, &job.sources);
        let tick = self.tick;
        self.tick = self.tick.wrapping_add(1);
        let fresh = now.saturating_duration_since(job.queued_at) <= MIC_METER_MAX_LEVEL_AGE;
        (tick % 3 == 0 && fresh).then_some(level)
    }
}

/// Runs the mic meter on its own thread: mirroring each writer's denoise and
/// gain costs about 0.9% of a core per writer (`mic_meter_cpu_cost`), which
/// stays off the ScreenCaptureKit callback. The thread ends when the capture
/// handler, which holds the sender, is dropped. A failed start or a panic is
/// logged, and the capture side then shows the raw level.
fn spawn_mic_meter(app: AppHandle) -> MicMeterQueue {
    let (sender, jobs) = std::sync::mpsc::sync_channel::<MicMeterJob>(MIC_METER_QUEUE_BUFFERS);
    let queue = MicMeterQueue::new(Some(sender));
    let mut worker = MicMeterWorker::new(Arc::clone(&queue.dropped));
    let spawned = std::thread::Builder::new()
        .name("clips-mic-meter".into())
        .spawn(move || {
            let run = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                for job in jobs {
                    if let Some(level) = worker.handle(&job, Instant::now()) {
                        let _ = app.emit(
                            "voice:audio-level",
                            serde_json::json!({ "level": level, "source": "mic" }),
                        );
                    }
                }
            }));
            if run.is_err() {
                crate::logfile::diagnostic("[capture-health] mic meter worker panicked");
            }
        });
    match spawned {
        Ok(_) => queue,
        Err(error) => {
            crate::logfile::diagnostic(&format!(
                "[capture-health] mic meter worker failed to start: {error}"
            ));
            MicMeterQueue::new(None)
        }
    }
}

/// The mixer timeline as a mic buffer was pushed, taken under the mixer lock.
#[derive(Clone, Copy, Debug, PartialEq)]
struct MixerMicSnapshot {
    pts_seconds: f64,
    pause_offset_seconds: f64,
    anchor_seconds: Option<f64>,
    out_pos: i64,
    /// The mixer's shared peak limiter gain (`MixGainStage::limiter`), which
    /// loud system audio pulls below 1 for the mic too.
    limiter_gain: f32,
}

/// A writer whose mic processing the meter mirrors.
#[derive(Clone, Copy, Debug, PartialEq)]
struct MicMeterSource {
    writer_id: u64,
    pause_offset_seconds: f64,
    mixes_system_audio: bool,
    /// The writer's mixer timeline as of this mic buffer: its anchor (set by
    /// whichever source arrived first) and output position (raised to the
    /// session start by `set_min_start`), so the meter places the mic where
    /// the mixer will.
    mixer_anchor_seconds: Option<f64>,
    mixer_out_pos: i64,
    /// The mixer's peak limiter gain as of this mic buffer; the saved mic is
    /// scaled by it after `MicAutoGain`.
    mixer_limiter_gain: f32,
}

impl MicMeterSource {
    /// `Some` when `writer` denoises and boosts the mic and just pushed the
    /// buffer at `pts_seconds` into its mixer.
    fn pushed(writer: &CustomScreenCaptureWriter, pts_seconds: f64) -> Option<Self> {
        if !writer.applies_mic_auto_gain {
            return None;
        }
        let snapshot = writer.mic_meter_snapshot.lock().ok()?.take();
        Self::from_snapshot(
            writer.meter_id,
            writer.mixes_system_audio,
            snapshot,
            pts_seconds,
        )
    }

    /// The source for the buffer at `pts_seconds`, if `snapshot` is from it;
    /// a writer that skipped this buffer (not recording, sink paused) leaves
    /// none, or an older one.
    fn from_snapshot(
        writer_id: u64,
        mixes_system_audio: bool,
        snapshot: Option<MixerMicSnapshot>,
        pts_seconds: f64,
    ) -> Option<Self> {
        let snapshot = snapshot.filter(|snapshot| snapshot.pts_seconds == pts_seconds)?;
        Some(Self {
            writer_id,
            pause_offset_seconds: snapshot.pause_offset_seconds,
            mixes_system_audio,
            mixer_anchor_seconds: snapshot.anchor_seconds,
            mixer_out_pos: snapshot.out_pos,
            mixer_limiter_gain: snapshot.limiter_gain,
        })
    }
}

/// The recording bar's mic level. When the saved audio is denoised and
/// boosted, the meter mirrors that processing for each writer saving the mic
/// and shows the first one's level, so background noise the recording
/// removes can't hide the "No mic sound" warning. Otherwise it shows the raw
/// peak. Each writer's meter state lives as long as the writer's own, so a
/// paused Clip sink or a switch between writers keeps it.
struct MicMeter {
    writers: std::collections::HashMap<u64, WriterMicMeter>,
    uses: u64,
}

impl MicMeter {
    fn new() -> Self {
        Self {
            writers: std::collections::HashMap::new(),
            uses: 0,
        }
    }

    /// `mono` is 48 kHz mono mic audio starting at `pts_seconds` (the source
    /// timestamp the recording's mixers also get). `sources` are the writers
    /// saving it with denoise and gain, the one to show first.
    fn level(&mut self, mono: &[f32], pts_seconds: f64, sources: &[MicMeterSource]) -> f32 {
        if mono.is_empty() {
            return 0.0;
        }
        let Some(shown) = sources.first() else {
            return peak_level(mono);
        };
        self.uses += 1;
        let mut level = 0.0;
        for source in sources {
            let meter = self
                .writers
                .entry(source.writer_id)
                .or_insert_with(WriterMicMeter::new);
            meter.last_used = self.uses;
            let writer_level = meter.level(mono, pts_seconds, source);
            if source.writer_id == shown.writer_id {
                level = writer_level;
            }
        }
        while self.writers.len() > MIC_METER_MAX_WRITERS {
            let Some(oldest) = self
                .writers
                .iter()
                .min_by_key(|(_, meter)| meter.last_used)
                .map(|(id, _)| *id)
            else {
                break;
            };
            self.writers.remove(&oldest);
        }
        level
    }
}

/// One writer's mic processing, mirrored: `LiveAudioMixer` runs the mic
/// through `MicDenoiser` (same timestamps, so it resets on the same gaps and,
/// like `set_pause_offset`, on a pause), places it on its timeline with
/// `push_at` (zero-filling gaps), and feeds every timeline sample to
/// `MicAutoGain`. This does the same with the same types and constants.
struct WriterMicMeter {
    denoiser: MicDenoiser,
    /// The recording's own gain stage (`MicAutoGain`, same parameters), fed
    /// the same samples, so the meter's boost follows the saved audio's
    /// warmup, duck and boost timing exactly.
    auto_gain: MicAutoGain,
    last_level: f32,
    pause_offset_seconds: Option<f64>,
    anchor_seconds: Option<f64>,
    end_frame: Option<i64>,
    last_used: u64,
}

impl WriterMicMeter {
    fn new() -> Self {
        Self {
            denoiser: MicDenoiser::new(),
            auto_gain: MicAutoGain::for_meter(AUDIO_OUTPUT_SAMPLE_RATE as i32),
            last_level: 0.0,
            pause_offset_seconds: None,
            anchor_seconds: None,
            end_frame: None,
            last_used: 0,
        }
    }

    fn level(&mut self, mono: &[f32], pts_seconds: f64, source: &MicMeterSource) -> f32 {
        // As `LiveAudioMixer::set_pause_offset`: a resume resets the denoiser.
        if self
            .pause_offset_seconds
            .is_some_and(|previous| source.pause_offset_seconds > previous + f64::EPSILON)
        {
            self.denoiser.reset();
        }
        self.pause_offset_seconds = Some(source.pause_offset_seconds);
        // The mixer's denoiser mixes stereo to mono first, so duplicated mono
        // gives it the same input.
        let stereo: Vec<f32> = mono.iter().flat_map(|&sample| [sample, sample]).collect();
        let frames = self.denoiser.process(&stereo, pts_seconds);
        // The denoiser works in 10 ms frames; a short buffer may complete none.
        if frames.is_empty() {
            return self.last_level;
        }
        let mut level = 0.0_f32;
        for (frame, frame_pts) in frames {
            let cleaned: Vec<f32> = frame.iter().step_by(2).copied().collect();
            level = level.max(self.push_timeline(&cleaned, frame_pts, source));
        }
        // The mixer's shared peak limiter scales the boosted mic too, so loud
        // system audio can push the saved mic down; use its current gain.
        let level = level * source.mixer_limiter_gain.clamp(0.0, 1.0);
        self.last_level = level;
        level
    }

    /// As `LiveAudioMixer::push_timeline` and `MixerTimeline::push_at` for the
    /// mic, then `MixGainStage` over the new timeline samples. The frame index
    /// uses the mixer's anchor (its first source, maybe system audio); the
    /// first push starts at the mixer's output position, so mic audio from
    /// before the session start is dropped as the mixer drops it. When the
    /// mixer has emitted past the mic's end (system audio kept it running
    /// through a mic stall) its gain stage saw zeros there, so the meter's
    /// does too; a further gap is zero-filled up to the mixer's 2 s cap, and
    /// overlap is dropped. Returns the boosted peak of the new samples.
    fn push_timeline(&mut self, mono: &[f32], pts_seconds: f64, source: &MicMeterSource) -> f32 {
        if mono.is_empty() {
            return 0.0;
        }
        let sample_rate = AUDIO_OUTPUT_SAMPLE_RATE as i64;
        let pts_seconds = pts_seconds - source.pause_offset_seconds;
        // Before the mixer has any audio, this frame becomes its anchor.
        let anchor = source
            .mixer_anchor_seconds
            .unwrap_or_else(|| *self.anchor_seconds.get_or_insert(pts_seconds));
        let frame_index = (((pts_seconds - anchor) * sample_rate as f64).round() as i64).max(0);
        let mut end = self
            .end_frame
            .unwrap_or_else(|| frame_index.max(source.mixer_out_pos));
        if source.mixer_out_pos > end {
            if source.mixes_system_audio {
                let emitted = source.mixer_out_pos - end;
                for _ in 0..emitted.min(sample_rate * MIC_METER_MAX_GAP_FEED_SECONDS) {
                    self.auto_gain.next_gain(0.0, 0.0);
                }
            }
            end = source.mixer_out_pos;
        }
        if frame_index > end {
            let gap = (frame_index - end).min(sample_rate * 2);
            for _ in 0..gap {
                self.auto_gain.next_gain(0.0, 0.0);
            }
            end += gap;
        }
        let overlap = (end - frame_index).max(0) as usize;
        let fresh = mono.get(overlap..).unwrap_or_default();
        self.end_frame = Some(end + fresh.len() as i64);
        self.boosted_level(fresh)
    }

    /// Peak level of denoised mono `samples` after the recording's mic gain,
    /// applied per sample as `MixGainStage` does (its mic channels are equal).
    fn boosted_level(&mut self, samples: &[f32]) -> f32 {
        samples
            .iter()
            .map(|&sample| (sample * self.auto_gain.next_gain(sample, sample)).abs())
            .fold(0.0_f32, f32::max)
            .min(1.0)
    }
}

fn peak_level(samples: &[f32]) -> f32 {
    samples
        .iter()
        .copied()
        .map(f32::abs)
        .fold(0.0_f32, f32::max)
        .min(1.0)
}

struct MicAutoGain {
    mean_square: f32,
    gain: f32,
    levelled: bool,
    envelope_coefficient: f32,
    warmup_coefficient: f32,
    duck_coefficient: f32,
    boost_coefficient: f32,
    log_levelled: bool,
}

impl MicAutoGain {
    /// The mic meter's copy of the recording's gain stage: identical, but it
    /// doesn't log, so the capture-health log only reports the recording.
    fn for_meter(sample_rate: i32) -> Self {
        Self {
            log_levelled: false,
            ..Self::new(sample_rate)
        }
    }

    fn new(sample_rate: i32) -> Self {
        Self {
            log_levelled: true,
            mean_square: 0.0,
            gain: 1.0,
            levelled: false,
            envelope_coefficient: one_pole_coefficient(MIC_AGC_ENVELOPE_SECONDS, sample_rate),
            warmup_coefficient: one_pole_coefficient(MIC_AGC_WARMUP_SECONDS, sample_rate),
            duck_coefficient: one_pole_coefficient(MIC_AGC_DUCK_SECONDS, sample_rate),
            boost_coefficient: one_pole_coefficient(MIC_AGC_BOOST_SECONDS, sample_rate),
        }
    }

    fn next_gain(&mut self, left: f32, right: f32) -> f32 {
        let peak = left.abs().max(right.abs());
        self.mean_square += (peak * peak - self.mean_square) * self.envelope_coefficient;
        let rms = self.mean_square.max(0.0).sqrt();
        if rms >= MIC_AGC_NOISE_FLOOR_RMS {
            let target = (MIC_AGC_TARGET_RMS / rms).clamp(MIC_AGC_MIN_GAIN, MIC_AGC_MAX_GAIN);
            let coefficient = if !self.levelled {
                self.warmup_coefficient
            } else if target < self.gain {
                self.duck_coefficient
            } else {
                self.boost_coefficient
            };
            self.gain += (target - self.gain) * coefficient;
            if !self.levelled && (self.gain - target).abs() <= target * MIC_AGC_CONVERGED_TOLERANCE
            {
                self.levelled = true;
                if self.log_levelled {
                    crate::logfile::diagnostic(&format!(
                        "[capture-health] mic auto-gain levelled: rms={rms:.6} gain={:.2} capped={}",
                        self.gain,
                        self.gain >= MIC_AGC_MAX_GAIN * 0.99
                    ));
                }
            }
        }
        self.gain
    }
}

struct MicDenoiser {
    state: Box<nnnoiseless::DenoiseState<'static>>,
    pending: Vec<f32>,
    pending_start_pts: Option<f64>,
    first_frame: bool,
}

impl MicDenoiser {
    const SAMPLE_RATE: f64 = 48_000.0;
    const SCALE: f32 = 32_768.0;

    fn new() -> Self {
        Self {
            state: nnnoiseless::DenoiseState::new(),
            pending: Vec::new(),
            pending_start_pts: None,
            first_frame: true,
        }
    }

    fn reset(&mut self) {
        self.state = nnnoiseless::DenoiseState::new();
        self.pending.clear();
        self.pending_start_pts = None;
        self.first_frame = true;
    }

    fn process(&mut self, interleaved: &[f32], pts_seconds: f64) -> Vec<(Vec<f32>, f64)> {
        let frame_count = interleaved.len() / 2;
        if frame_count == 0 {
            return Vec::new();
        }

        if let Some(start) = self.pending_start_pts {
            let expected = start + self.pending.len() as f64 / Self::SAMPLE_RATE;
            if (pts_seconds - expected).abs() > 0.02 {
                self.reset();
            }
        }
        if self.pending_start_pts.is_none() {
            self.pending_start_pts = Some(pts_seconds);
        }
        self.pending
            .extend(interleaved[..frame_count * 2].chunks_exact(2).map(|frame| {
                ((frame[0] + frame[1]) * 0.5 * Self::SCALE).clamp(-Self::SCALE, Self::SCALE)
            }));

        let frame_size = nnnoiseless::DenoiseState::FRAME_SIZE;
        let mut output = Vec::new();
        while self.pending.len() >= frame_size {
            let start = self.pending_start_pts.unwrap_or(pts_seconds);
            let input = self.pending[..frame_size].to_vec();
            let mut denoised = vec![0.0_f32; frame_size];
            self.state.process_frame(&mut denoised, &input);
            let samples = if self.first_frame { &input } else { &denoised };
            output.push((Self::stereo_samples(samples), start));
            self.first_frame = false;
            self.pending.drain(..frame_size);
            self.pending_start_pts = Some(start + frame_size as f64 / Self::SAMPLE_RATE);
        }
        output
    }

    fn flush(&mut self) -> Vec<(Vec<f32>, f64)> {
        if self.pending.is_empty() {
            return Vec::new();
        }
        let frame_size = nnnoiseless::DenoiseState::FRAME_SIZE;
        let count = self.pending.len();
        let start = self.pending_start_pts.unwrap_or(0.0);
        let mut input = vec![0.0_f32; frame_size];
        input[..count].copy_from_slice(&self.pending);
        let mut denoised = vec![0.0_f32; frame_size];
        self.state.process_frame(&mut denoised, &input);
        let samples = if self.first_frame { &input } else { &denoised };
        let result = vec![(Self::stereo_samples(&samples[..count]), start)];
        self.pending.clear();
        self.pending_start_pts = None;
        self.first_frame = false;
        result
    }

    fn stereo_samples(mono: &[f32]) -> Vec<f32> {
        let mut stereo = Vec::with_capacity(mono.len() * 2);
        for &sample in mono {
            let sample = (sample / Self::SCALE).clamp(-1.0, 1.0);
            stereo.extend([sample, sample]);
        }
        stereo
    }
}

struct PeakLimiter {
    gain: f32,
    release_coefficient: f32,
}

impl PeakLimiter {
    fn new(sample_rate: i32) -> Self {
        Self {
            gain: 1.0,
            release_coefficient: one_pole_coefficient(MIX_LIMIT_RELEASE_SECONDS, sample_rate),
        }
    }

    fn next_gain(&mut self, peak: f32) -> f32 {
        self.gain += (1.0 - self.gain) * self.release_coefficient;
        if peak > MIX_LIMIT_CEILING {
            self.gain = self.gain.min(MIX_LIMIT_CEILING / peak);
        }
        self.gain
    }
}

struct MixGainStage {
    voice_cleanup_enabled: bool,
    mic: MicAutoGain,
    limiter: PeakLimiter,
}

impl MixGainStage {
    fn new(sample_rate: i32, voice_cleanup_enabled: bool) -> Self {
        Self {
            voice_cleanup_enabled,
            mic: MicAutoGain::new(sample_rate),
            limiter: PeakLimiter::new(sample_rate),
        }
    }

    fn frame(&mut self, system: (f32, f32), mic: (f32, f32)) -> (f32, f32) {
        let mic_gain = if self.voice_cleanup_enabled {
            self.mic.next_gain(mic.0, mic.1)
        } else {
            1.0
        };
        let left = system.0 + mic.0 * mic_gain;
        let right = system.1 + mic.1 * mic_gain;
        let limit = self.limiter.next_gain(left.abs().max(right.abs()));
        (
            (left * limit).clamp(-1.0, 1.0),
            (right * limit).clamp(-1.0, 1.0),
        )
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum MixSource {
    System,
    Mic,
}

struct MixerTimeline {
    base_frame: i64,
    samples: Vec<f32>,
    started: bool,
    last_push: Option<Instant>,
}

impl MixerTimeline {
    fn new() -> Self {
        Self {
            base_frame: 0,
            samples: Vec::new(),
            started: false,
            last_push: None,
        }
    }

    fn end_frame(&self) -> i64 {
        self.base_frame + (self.samples.len() / 2) as i64
    }

    fn sample_at(&self, frame: i64) -> (f32, f32) {
        if frame < self.base_frame {
            return (0.0, 0.0);
        }
        let offset = ((frame - self.base_frame) as usize) * 2;
        if offset + 1 < self.samples.len() {
            (self.samples[offset], self.samples[offset + 1])
        } else {
            (0.0, 0.0)
        }
    }

    fn push_at(
        &mut self,
        frame_index: i64,
        interleaved: &[f32],
        min_base_frame: i64,
        max_gap: i64,
    ) {
        let frames = interleaved.len() / 2;
        if frames == 0 {
            return;
        }
        if !self.started {
            self.started = true;
            self.base_frame = frame_index.max(min_base_frame);
        }

        let cur_end = self.end_frame();
        if frame_index > cur_end {
            let gap = (frame_index - cur_end).min(max_gap) as usize;
            self.samples
                .extend(std::iter::repeat(0.0_f32).take(gap * 2));
        }

        let overlap_frames = (cur_end - frame_index).max(0) as usize;
        if overlap_frames < frames {
            self.samples
                .extend_from_slice(&interleaved[overlap_frames * 2..]);
        }
    }
}

enum SourceBound {
    Active(i64),
    Stalled,
    Pending,
    Absent,
}

struct LiveAudioMixer {
    format_desc: screencapturekit::cm::CMFormatDescription,
    sample_rate: i32,
    include_microphone: bool,
    capture_system_audio: bool,
    rebase_output: bool,
    session_start_seconds: Option<f64>,
    pause_offset_seconds: f64,
    anchor_seconds: Option<f64>,
    out_pos: i64,
    system: MixerTimeline,
    mic: MixerTimeline,
    mic_denoiser: Option<MicDenoiser>,
    gain: MixGainStage,
    created_at: Instant,
}

impl LiveAudioMixer {
    fn new(
        rebase_output: bool,
        include_microphone: bool,
        capture_system_audio: bool,
        voice_cleanup_enabled: bool,
    ) -> Result<Self, String> {
        let sample_rate = AUDIO_OUTPUT_SAMPLE_RATE as i32;
        let asbd = AudioStreamBasicDescription {
            sample_rate: AUDIO_OUTPUT_SAMPLE_RATE as f64,
            format_id: AUDIO_FORMAT_LPCM,
            format_flags: AUDIO_FORMAT_FLAGS_FLOAT_PACKED,
            bytes_per_packet: 8,
            frames_per_packet: 1,
            bytes_per_frame: 8,
            channels_per_frame: 2,
            bits_per_channel: 32,
            reserved: 0,
        };
        let mut desc: *mut std::ffi::c_void = std::ptr::null_mut();
        let status = unsafe {
            CMAudioFormatDescriptionCreate(
                std::ptr::null(),
                &asbd,
                0,
                std::ptr::null(),
                0,
                std::ptr::null(),
                std::ptr::null(),
                &mut desc,
            )
        };
        if status != 0 || desc.is_null() {
            return Err(format!(
                "CMAudioFormatDescriptionCreate failed (status={status})"
            ));
        }
        let format_desc = screencapturekit::cm::CMFormatDescription::from_raw(desc)
            .ok_or_else(|| "CMAudioFormatDescription wrap failed".to_string())?;
        Ok(Self {
            format_desc,
            sample_rate,
            include_microphone,
            capture_system_audio,
            rebase_output,
            session_start_seconds: None,
            pause_offset_seconds: 0.0,
            anchor_seconds: None,
            out_pos: 0,
            system: MixerTimeline::new(),
            mic: MixerTimeline::new(),
            mic_denoiser: voice_cleanup_enabled.then(MicDenoiser::new),
            gain: MixGainStage::new(sample_rate, voice_cleanup_enabled),
            created_at: Instant::now(),
        })
    }

    fn push(&mut self, source: MixSource, interleaved: &[f32], pts_seconds: f64) {
        if source == MixSource::Mic {
            let processed = self
                .mic_denoiser
                .as_mut()
                .map(|denoiser| denoiser.process(interleaved, pts_seconds));
            if let Some(processed) = processed {
                for (processed, processed_pts) in processed {
                    self.push_timeline(MixSource::Mic, &processed, processed_pts);
                }
                return;
            }
        }
        self.push_timeline(source, interleaved, pts_seconds);
    }

    fn push_timeline(&mut self, source: MixSource, interleaved: &[f32], pts_seconds: f64) {
        let frames = interleaved.len() / 2;
        if frames == 0 {
            return;
        }
        let pts_seconds = pts_seconds - self.pause_offset_seconds;
        let anchor = *self.anchor_seconds.get_or_insert(pts_seconds);
        let frame_index =
            (((pts_seconds - anchor) * self.sample_rate as f64).round() as i64).max(0);
        let out_pos = self.out_pos;
        let max_gap = self.sample_rate as i64 * 2;
        let timeline = match source {
            MixSource::System => &mut self.system,
            MixSource::Mic => &mut self.mic,
        };
        timeline.push_at(frame_index, interleaved, out_pos, max_gap);
        timeline.last_push = Some(Instant::now());
    }

    fn set_pause_offset(&mut self, seconds: f64) {
        if seconds > self.pause_offset_seconds + f64::EPSILON {
            if let Some(denoiser) = self.mic_denoiser.as_mut() {
                denoiser.reset();
            }
        }
        self.pause_offset_seconds = seconds;
    }

    /// Pushes a buffer, then applies the session-start floor (when the writer
    /// has started). For a mic buffer, returns the timeline the meter needs,
    /// taken after both: the anchor this push may have set and the output
    /// position the floor may have raised, so pre-session samples the mixer
    /// drops are dropped by the meter too.
    fn push_and_floor(
        &mut self,
        source: MixSource,
        interleaved: &[f32],
        pts_seconds: f64,
        session_start_seconds: Option<f64>,
    ) -> Option<MixerMicSnapshot> {
        self.push(source, interleaved, pts_seconds);
        if let Some(start_seconds) = session_start_seconds {
            self.set_min_start(start_seconds);
        }
        (source == MixSource::Mic).then(|| MixerMicSnapshot {
            pts_seconds,
            pause_offset_seconds: self.pause_offset_seconds,
            anchor_seconds: self.anchor_seconds,
            out_pos: self.out_pos,
            limiter_gain: self.gain.limiter.gain,
        })
    }

    fn set_min_start(&mut self, start_seconds: f64) {
        self.session_start_seconds = Some(start_seconds);
        if let Some(anchor) = self.anchor_seconds {
            let floor = (((start_seconds - anchor) * self.sample_rate as f64).ceil() as i64).max(0);
            if floor > self.out_pos {
                self.out_pos = floor;
                self.drain_consumed();
            }
        }
    }

    fn classify(&self, timeline: &MixerTimeline, now: Instant) -> SourceBound {
        if !timeline.started {
            if now.duration_since(self.created_at) < MIX_SOURCE_GRACE {
                SourceBound::Pending
            } else {
                SourceBound::Absent
            }
        } else if timeline
            .last_push
            .map_or(true, |t| now.duration_since(t) >= MIX_STALL_TIMEOUT)
        {
            SourceBound::Stalled
        } else {
            SourceBound::Active(timeline.end_frame())
        }
    }

    fn compute_safe_end(&self, flush: bool) -> i64 {
        if flush {
            let mut end = self.out_pos;
            if self.capture_system_audio {
                end = end.max(self.system.end_frame());
            }
            if self.include_microphone {
                end = end.max(self.mic.end_frame());
            }
            return end;
        }
        let now = Instant::now();
        let sys = self
            .capture_system_audio
            .then(|| self.classify(&self.system, now));
        let mic = self
            .include_microphone
            .then(|| self.classify(&self.mic, now));
        if sys
            .as_ref()
            .is_some_and(|bound| matches!(bound, SourceBound::Pending))
            || mic
                .as_ref()
                .is_some_and(|bound| matches!(bound, SourceBound::Pending))
        {
            return self.out_pos;
        }
        let mut bound = i64::MAX;
        let mut any_active = false;
        for b in [sys.as_ref(), mic.as_ref()].into_iter().flatten() {
            if let SourceBound::Active(end) = b {
                bound = bound.min(*end);
                any_active = true;
            }
        }
        if any_active {
            bound
        } else {
            let mut end = self.out_pos;
            if self.capture_system_audio {
                end = end.max(self.system.end_frame());
            }
            if self.include_microphone {
                end = end.max(self.mic.end_frame());
            }
            end
        }
    }

    fn drain_ready(
        &mut self,
        flush: bool,
    ) -> Result<Vec<screencapturekit::cm::CMSampleBuffer>, String> {
        if flush {
            let processed = self.mic_denoiser.as_mut().map(MicDenoiser::flush);
            if let Some(processed) = processed {
                for (processed, processed_pts) in processed {
                    self.push_timeline(MixSource::Mic, &processed, processed_pts);
                }
            }
        }
        if self.anchor_seconds.is_none() {
            return Ok(Vec::new());
        }
        let safe_end = self.compute_safe_end(flush);
        if safe_end <= self.out_pos {
            return Ok(Vec::new());
        }
        let mut emitted = Vec::new();
        let mut a = self.out_pos;
        while a < safe_end {
            let b = (a + MIX_CHUNK_FRAMES).min(safe_end);
            let n = (b - a) as usize;
            let mut interleaved = vec![0.0_f32; n * 2];
            for f in 0..n {
                let frame = a + f as i64;
                let (left, right) = self
                    .gain
                    .frame(self.system.sample_at(frame), self.mic.sample_at(frame));
                interleaved[f * 2] = left;
                interleaved[f * 2 + 1] = right;
            }
            emitted.push(self.build_sample_buffer(&interleaved, a)?);
            a = b;
        }
        self.out_pos = safe_end;
        self.drain_consumed();
        Ok(emitted)
    }

    fn drain_consumed(&mut self) {
        let out_pos = self.out_pos;
        for timeline in [&mut self.system, &mut self.mic] {
            if out_pos > timeline.base_frame {
                let drop_frames = (out_pos - timeline.base_frame) as usize;
                let drop_samples = (drop_frames * 2).min(timeline.samples.len());
                timeline.samples.drain(0..drop_samples);
                timeline.base_frame = out_pos;
            }
        }
    }

    fn build_sample_buffer(
        &self,
        interleaved: &[f32],
        start_frame: i64,
    ) -> Result<screencapturekit::cm::CMSampleBuffer, String> {
        let frames = interleaved.len() / 2;
        let bytes = unsafe {
            std::slice::from_raw_parts(
                interleaved.as_ptr() as *const u8,
                std::mem::size_of_val(interleaved),
            )
        };
        let block = screencapturekit::cm::CMBlockBuffer::create(bytes)
            .ok_or_else(|| "CMBlockBuffer create failed".to_string())?;
        let anchor = self.anchor_seconds.unwrap_or(0.0);
        let base = if self.rebase_output {
            self.session_start_seconds.unwrap_or(anchor)
        } else {
            0.0
        };
        let pts_value = ((anchor - base) * self.sample_rate as f64).round() as i64 + start_frame;
        let pts = ObjcCMTime {
            value: pts_value,
            timescale: self.sample_rate,
            flags: 1,
            epoch: 0,
        };
        let mut out: *mut std::ffi::c_void = std::ptr::null_mut();
        let status = unsafe {
            CMAudioSampleBufferCreateReadyWithPacketDescriptions(
                std::ptr::null(),
                block.as_ptr(),
                self.format_desc.as_ptr(),
                frames as isize,
                pts,
                std::ptr::null(),
                &mut out,
            )
        };
        if status != 0 || out.is_null() {
            return Err(format!(
                "CMAudioSampleBufferCreate failed (status={status})"
            ));
        }
        screencapturekit::cm::CMSampleBuffer::from_raw(out)
            .ok_or_else(|| "CMSampleBuffer wrap failed".to_string())
    }
}

fn describe_objc_exception(
    exc: Option<objc2::rc::Retained<objc2::exception::Exception>>,
) -> String {
    match exc {
        Some(e) => format!("{e:?}"),
        None => "unknown Objective-C exception".to_string(),
    }
}

#[repr(C)]
#[derive(Copy, Clone)]
struct ObjcCMSampleTimingInfo {
    duration: ObjcCMTime,
    presentation_time_stamp: ObjcCMTime,
    decode_time_stamp: ObjcCMTime,
}

fn rebased_time(
    t: screencapturekit::cm::CMTime,
    base: (i64, i32),
    pause_offset_seconds: f64,
) -> ObjcCMTime {
    const K_CMTIME_FLAG_VALID: u32 = 1;
    if t.flags & K_CMTIME_FLAG_VALID == 0 {
        return ObjcCMTime::from(t);
    }
    let (base_value, base_timescale) = base;
    let base_in_t = if t.timescale == base_timescale {
        base_value
    } else {
        (i128::from(base_value) * i128::from(t.timescale) / i128::from(base_timescale.max(1)))
            as i64
    };
    let pause_in_t = (pause_offset_seconds * f64::from(t.timescale)).round() as i64;
    ObjcCMTime {
        value: t.value - base_in_t - pause_in_t,
        timescale: t.timescale,
        flags: t.flags,
        epoch: t.epoch,
    }
}

fn retimed_sample_copy(
    sample: &screencapturekit::cm::CMSampleBuffer,
    timing: &screencapturekit::cm::CMSampleTimingInfo,
    base: (i64, i32),
    pause_offset_seconds: f64,
) -> Result<screencapturekit::cm::CMSampleBuffer, String> {
    let new_timing = ObjcCMSampleTimingInfo {
        duration: ObjcCMTime::from(timing.duration),
        presentation_time_stamp: rebased_time(
            timing.presentation_time_stamp,
            base,
            pause_offset_seconds,
        ),
        decode_time_stamp: rebased_time(timing.decode_time_stamp, base, pause_offset_seconds),
    };
    let mut out: *mut std::ffi::c_void = std::ptr::null_mut();
    let status = unsafe {
        CMSampleBufferCreateCopyWithNewTiming(
            std::ptr::null(),
            sample.as_ptr(),
            1,
            &new_timing,
            &mut out,
        )
    };
    if status != 0 || out.is_null() {
        return Err(format!(
            "CMSampleBufferCreateCopyWithNewTiming failed (status={status})"
        ));
    }
    screencapturekit::cm::CMSampleBuffer::from_raw(out)
        .ok_or_else(|| "retimed CMSampleBuffer wrap failed".to_string())
}

#[link(name = "CoreMedia", kind = "framework")]
extern "C" {
    fn CMAudioFormatDescriptionCreate(
        allocator: *const std::ffi::c_void,
        asbd: *const AudioStreamBasicDescription,
        layout_size: usize,
        layout: *const std::ffi::c_void,
        magic_cookie_size: usize,
        magic_cookie: *const std::ffi::c_void,
        extensions: *const std::ffi::c_void,
        format_description_out: *mut *mut std::ffi::c_void,
    ) -> i32;

    fn CMAudioSampleBufferCreateReadyWithPacketDescriptions(
        allocator: *const std::ffi::c_void,
        data_buffer: *mut std::ffi::c_void,
        format_description: *mut std::ffi::c_void,
        num_samples: isize,
        presentation_time_stamp: ObjcCMTime,
        packet_descriptions: *const std::ffi::c_void,
        sample_buffer_out: *mut *mut std::ffi::c_void,
    ) -> i32;

    fn CMSampleBufferCreateCopyWithNewTiming(
        allocator: *const std::ffi::c_void,
        original: *mut std::ffi::c_void,
        num_timing_entries: isize,
        timing_array: *const ObjcCMSampleTimingInfo,
        sample_buffer_out: *mut *mut std::ffi::c_void,
    ) -> i32;
}

#[repr(C)]
#[derive(Copy, Clone)]
struct ObjcCMTime {
    value: i64,
    timescale: i32,
    flags: u32,
    epoch: i64,
}

unsafe impl objc2::encode::RefEncode for ObjcCMTime {
    const ENCODING_REF: objc2::encode::Encoding =
        objc2::encode::Encoding::Pointer(&<Self as objc2::encode::Encode>::ENCODING);
}

unsafe impl objc2::encode::Encode for ObjcCMTime {
    const ENCODING: objc2::encode::Encoding = objc2::encode::Encoding::Struct(
        "CMTime",
        &[
            <i64 as objc2::encode::Encode>::ENCODING,
            <i32 as objc2::encode::Encode>::ENCODING,
            <u32 as objc2::encode::Encode>::ENCODING,
            <i64 as objc2::encode::Encode>::ENCODING,
        ],
    );
}

impl From<screencapturekit::cm::CMTime> for ObjcCMTime {
    fn from(value: screencapturekit::cm::CMTime) -> Self {
        Self {
            value: value.value,
            timescale: value.timescale,
            flags: value.flags,
            epoch: value.epoch,
        }
    }
}

unsafe fn av_class_named(name: &str) -> Option<&'static objc2::runtime::AnyClass> {
    let bytes = std::ffi::CString::new(name).ok()?;
    objc2::runtime::AnyClass::get(&bytes)
}

unsafe fn av_ns_string_from(s: &str) -> Option<objc2::rc::Retained<objc2::runtime::AnyObject>> {
    use objc2::runtime::AnyObject;
    use objc2::{class, msg_send};

    let cstr = std::ffi::CString::new(s).ok()?;
    let allocated: *mut AnyObject = msg_send![class!(NSString), alloc];
    if allocated.is_null() {
        return None;
    }
    let inited: *mut AnyObject = msg_send![allocated, initWithUTF8String: cstr.as_ptr()];
    if inited.is_null() {
        let _ = objc2::rc::Retained::from_raw(allocated);
        None
    } else {
        objc2::rc::Retained::from_raw(inited)
    }
}

unsafe fn av_file_url(path: &Path) -> Option<objc2::rc::Retained<objc2::runtime::AnyObject>> {
    use objc2::runtime::AnyObject;
    use objc2::{class, msg_send};

    let path_str = path.to_str()?;
    let nsstr = av_ns_string_from(path_str)?;
    let url: *mut AnyObject = msg_send![class!(NSURL), fileURLWithPath: &*nsstr];
    if url.is_null() {
        None
    } else {
        objc2::rc::Retained::retain(url)
    }
}

unsafe fn av_number_i64(value: i64) -> Option<objc2::rc::Retained<objc2::runtime::AnyObject>> {
    use objc2::runtime::AnyObject;
    use objc2::{class, msg_send};

    let raw: *mut AnyObject = msg_send![class!(NSNumber), numberWithLongLong: value];
    if raw.is_null() {
        None
    } else {
        objc2::rc::Retained::retain(raw)
    }
}

unsafe fn av_number_bool(value: bool) -> Option<objc2::rc::Retained<objc2::runtime::AnyObject>> {
    use objc2::runtime::AnyObject;
    use objc2::{class, msg_send};

    let raw: *mut AnyObject = msg_send![class!(NSNumber), numberWithBool: value];
    if raw.is_null() {
        None
    } else {
        objc2::rc::Retained::retain(raw)
    }
}

unsafe fn av_dict() -> Result<objc2::rc::Retained<objc2::runtime::AnyObject>, String> {
    use objc2::runtime::AnyObject;
    use objc2::{class, msg_send};

    let raw: *mut AnyObject = msg_send![class!(NSMutableDictionary), dictionary];
    if raw.is_null() {
        Err("NSMutableDictionary allocation failed".into())
    } else {
        objc2::rc::Retained::retain(raw)
            .ok_or_else(|| "NSMutableDictionary retain failed".to_string())
    }
}

unsafe fn av_dict_set(
    dict: &objc2::runtime::AnyObject,
    key: *const objc2::runtime::AnyObject,
    value: &objc2::runtime::AnyObject,
) {
    use objc2::msg_send;

    let _: () = msg_send![dict, setObject: value, forKey: key];
}

unsafe fn av_video_output_settings(
    width: u32,
    height: u32,
    frame_rate: u32,
) -> Result<objc2::rc::Retained<objc2::runtime::AnyObject>, String> {
    use objc2::runtime::AnyObject;

    #[link(name = "AVFoundation", kind = "framework")]
    extern "C" {
        static AVVideoCodecKey: *const AnyObject;
        static AVVideoCodecTypeH264: *const AnyObject;
        static AVVideoHeightKey: *const AnyObject;
        static AVVideoWidthKey: *const AnyObject;
        static AVVideoCompressionPropertiesKey: *const AnyObject;
        static AVVideoAllowFrameReorderingKey: *const AnyObject;
        static AVVideoAverageBitRateKey: *const AnyObject;
        static AVVideoExpectedSourceFrameRateKey: *const AnyObject;
        static AVVideoMaxKeyFrameIntervalKey: *const AnyObject;
    }

    let settings = av_dict()?;
    let width_value =
        av_number_i64(width as i64).ok_or_else(|| "NSNumber width failed".to_string())?;
    let height_value =
        av_number_i64(height as i64).ok_or_else(|| "NSNumber height failed".to_string())?;
    av_dict_set(&settings, AVVideoCodecKey, &*AVVideoCodecTypeH264);
    av_dict_set(&settings, AVVideoWidthKey, &width_value);
    av_dict_set(&settings, AVVideoHeightKey, &height_value);

    let compression = av_dict()?;
    let no_reordering =
        av_number_bool(false).ok_or_else(|| "NSNumber reordering flag failed".to_string())?;
    av_dict_set(&compression, AVVideoAllowFrameReorderingKey, &no_reordering);

    let average_bit_rate = capture_video_bit_rate(width, height, frame_rate);
    let bit_rate =
        av_number_i64(average_bit_rate).ok_or_else(|| "NSNumber bit rate failed".to_string())?;
    av_dict_set(&compression, AVVideoAverageBitRateKey, &bit_rate);
    let expected_fps = av_number_i64(i64::from(frame_rate))
        .ok_or_else(|| "NSNumber expected fps failed".to_string())?;
    av_dict_set(
        &compression,
        AVVideoExpectedSourceFrameRateKey,
        &expected_fps,
    );
    let keyframe_interval = av_number_i64(capture_keyframe_interval(frame_rate))
        .ok_or_else(|| "NSNumber keyframe interval failed".to_string())?;
    av_dict_set(
        &compression,
        AVVideoMaxKeyFrameIntervalKey,
        &keyframe_interval,
    );

    av_dict_set(&settings, AVVideoCompressionPropertiesKey, &compression);
    Ok(settings)
}

/// The writer's video budget at a frame rate: bits per pixel per frame.
fn capture_video_bit_rate(width: u32, height: u32, frame_rate: u32) -> i64 {
    (CAPTURE_VIDEO_BPP * f64::from(width) * f64::from(height) * f64::from(frame_rate)) as i64
}

/// About 0.75 s between keyframes at any frame rate, so every one-second
/// movie fragment keeps a sync sample.
fn capture_keyframe_interval(frame_rate: u32) -> i64 {
    (i64::from(frame_rate) * 3 / 4).max(1)
}

unsafe fn av_audio_output_settings(
) -> Result<objc2::rc::Retained<objc2::runtime::AnyObject>, String> {
    use objc2::runtime::AnyObject;

    #[link(name = "AVFoundation", kind = "framework")]
    extern "C" {
        static AVEncoderBitRateKey: *const AnyObject;
        static AVFormatIDKey: *const AnyObject;
        static AVNumberOfChannelsKey: *const AnyObject;
        static AVSampleRateKey: *const AnyObject;
    }

    let settings = av_dict()?;
    let format = av_number_i64(AUDIO_FORMAT_AAC)
        .ok_or_else(|| "NSNumber audio format failed".to_string())?;
    let sample_rate =
        av_number_i64(48_000).ok_or_else(|| "NSNumber sample rate failed".to_string())?;
    let channels = av_number_i64(2).ok_or_else(|| "NSNumber channels failed".to_string())?;
    let bitrate = av_number_i64(128_000).ok_or_else(|| "NSNumber bitrate failed".to_string())?;
    av_dict_set(&settings, AVFormatIDKey, &format);
    av_dict_set(&settings, AVSampleRateKey, &sample_rate);
    av_dict_set(&settings, AVNumberOfChannelsKey, &channels);
    av_dict_set(&settings, AVEncoderBitRateKey, &bitrate);
    Ok(settings)
}

unsafe fn av_make_audio_writer_input(
    input_cls: &objc2::runtime::AnyClass,
    writer: &objc2::runtime::AnyObject,
) -> Result<objc2::rc::Retained<objc2::runtime::AnyObject>, String> {
    use objc2::msg_send;
    use objc2::runtime::AnyObject;

    #[link(name = "AVFoundation", kind = "framework")]
    extern "C" {
        static AVMediaTypeAudio: *const AnyObject;
    }

    let settings = av_audio_output_settings()?;
    let raw: *mut AnyObject = msg_send![
        input_cls,
        assetWriterInputWithMediaType: AVMediaTypeAudio,
        outputSettings: &*settings
    ];
    if raw.is_null() {
        return Err("AVAssetWriterInput audio allocation failed".into());
    }
    let input = objc2::rc::Retained::retain(raw)
        .ok_or_else(|| "AVAssetWriterInput audio retain failed".to_string())?;
    let _: () = msg_send![&*input, setExpectsMediaDataInRealTime: true];
    let can_add: bool = msg_send![writer, canAddInput: &*input];
    if !can_add {
        return Err("AVAssetWriter cannot add audio input".into());
    }
    let _: () = msg_send![writer, addInput: &*input];
    Ok(input)
}

unsafe fn av_error_suffix(err_obj: *mut objc2::runtime::AnyObject) -> String {
    if err_obj.is_null() {
        return String::new();
    }
    let desc_obj: *mut objc2::runtime::AnyObject = objc2::msg_send![err_obj, localizedDescription];
    let mut out = av_string_suffix(desc_obj);

    let domain_obj: *mut objc2::runtime::AnyObject = objc2::msg_send![err_obj, domain];
    let code: i64 = objc2::msg_send![err_obj, code];
    out.push_str(&format!(
        " [domain{} code={code}]",
        av_string_suffix(domain_obj)
    ));

    let reason_obj: *mut objc2::runtime::AnyObject =
        objc2::msg_send![err_obj, localizedFailureReason];
    if !reason_obj.is_null() {
        out.push_str(&format!(" reason{}", av_string_suffix(reason_obj)));
    }

    if let Some(cls) = av_class_named("NSString") {
        let key_cstr = b"NSUnderlyingError\0".as_ptr() as *const i8;
        let key: *mut objc2::runtime::AnyObject =
            objc2::msg_send![cls, stringWithUTF8String: key_cstr];
        if !key.is_null() {
            let user_info: *mut objc2::runtime::AnyObject = objc2::msg_send![err_obj, userInfo];
            if !user_info.is_null() {
                let underlying: *mut objc2::runtime::AnyObject =
                    objc2::msg_send![user_info, objectForKey: key];
                if !underlying.is_null() {
                    let u_domain: *mut objc2::runtime::AnyObject =
                        objc2::msg_send![underlying, domain];
                    let u_code: i64 = objc2::msg_send![underlying, code];
                    out.push_str(&format!(
                        " underlying=[domain{} code={u_code}]",
                        av_string_suffix(u_domain)
                    ));
                }
            }
        }
    }
    out
}

unsafe fn av_writer_error_suffix(writer: &objc2::runtime::AnyObject) -> String {
    let status: i64 = objc2::msg_send![writer, status];
    let err_obj: *mut objc2::runtime::AnyObject = objc2::msg_send![writer, error];
    format!(" (writer status={status}){}", av_error_suffix(err_obj))
}

unsafe fn av_string_suffix(obj: *mut objc2::runtime::AnyObject) -> String {
    if obj.is_null() {
        return String::new();
    }
    let utf8: *const i8 = objc2::msg_send![obj, UTF8String];
    if utf8.is_null() {
        return String::new();
    }
    let cstr = std::ffi::CStr::from_ptr(utf8);
    format!(": {}", cstr.to_string_lossy())
}

#[derive(Clone)]
struct RestartParams {
    recording_id: Option<String>,
    include_audio: bool,
    capture_system_audio: bool,
    include_camera_overlay: bool,
    emit_recorder_stop: bool,
    mic_device_id: Option<String>,
    mic_device_label: Option<String>,
    target_display_id: Option<u32>,
    require_target_display: bool,
    target_window_id: Option<u32>,
    target_window_dimensions: Option<(u32, u32)>,
    alignment_generation: u64,
    capture_region: Option<NativeCaptureRegion>,
    width: u32,
    height: u32,
    /// The producer's cadence. Clones share it, so a cadence change reaches
    /// pause/resume and watchdog rebuilds.
    frame_rate: Arc<CaptureFrameRate>,
}

impl RestartParams {
    /// The rate a rebuilt stream is built at: the demand-derived target, not
    /// whatever the live stream last confirmed.
    fn frame_rate(&self) -> u32 {
        self.frame_rate.target()
    }
}

const UNKNOWN_APPLIED_FRAME_RATE: u32 = 0;

/// A producer's cadence, kept as two rates. `target` is what current demand
/// asks for; every rebuild (resume, watchdog) builds at it. `applied` is what
/// the live stream last confirmed. A failed `update_configuration` may have
/// partly applied, so it leaves `applied` unknown, and the next acquire or
/// release then always updates instead of skipping on an equality check.
#[derive(Debug)]
struct CaptureFrameRate {
    target: AtomicU32,
    applied: AtomicU32,
}

impl CaptureFrameRate {
    fn new(frame_rate: u32) -> Self {
        Self {
            target: AtomicU32::new(frame_rate),
            applied: AtomicU32::new(frame_rate),
        }
    }

    fn target(&self) -> u32 {
        self.target.load(Ordering::SeqCst)
    }

    fn set_target(&self, frame_rate: u32) {
        self.target.store(frame_rate, Ordering::SeqCst);
    }

    fn applied(&self) -> Option<u32> {
        match self.applied.load(Ordering::SeqCst) {
            UNKNOWN_APPLIED_FRAME_RATE => None,
            frame_rate => Some(frame_rate),
        }
    }

    fn mark_applied(&self, frame_rate: u32) {
        self.applied.store(frame_rate, Ordering::SeqCst);
    }

    fn mark_unknown(&self) {
        self.applied
            .store(UNKNOWN_APPLIED_FRAME_RATE, Ordering::SeqCst);
    }
}

#[derive(Debug, Eq, PartialEq)]
enum CadenceApply {
    Unchanged,
    DeferredWhilePaused,
    Updated,
}

/// Record `target` and bring the live stream to it with `update`. A paused
/// producer has no live stream: resume builds its replacement at the target.
fn apply_cadence_target(
    rate: &CaptureFrameRate,
    target: u32,
    paused: bool,
    update: impl FnOnce() -> Result<(), String>,
) -> Result<CadenceApply, String> {
    rate.set_target(target);
    if rate.applied() == Some(target) {
        return Ok(CadenceApply::Unchanged);
    }
    if paused {
        return Ok(CadenceApply::DeferredWhilePaused);
    }
    match update() {
        Ok(()) => {
            rate.mark_applied(target);
            Ok(CadenceApply::Updated)
        }
        Err(error) => {
            rate.mark_unknown();
            Err(error)
        }
    }
}

#[derive(Debug, Eq, PartialEq)]
pub(crate) enum CadenceRetry {
    /// The live stream is confirmed at the target. Always the case with the
    /// passive flag off, where every demand matches the producer's base rate.
    NotNeeded,
    /// A cadence change, pause, resume or watchdog rebuild holds the cadence
    /// lock. That owner settles the rate; otherwise the next rotation retries.
    Busy,
    /// Resume rebuilds the stream at the target.
    Paused,
    Updated,
}

/// Make one attempt to bring a producer whose last live update failed to the
/// rate its current demand asks for. Callers make at most one attempt per
/// segment rotation, so repeated failures can't turn into a retry storm.
/// Returns before taking any lock while the applied rate matches the target,
/// and never waits for the cadence lock.
fn retry_cadence_target(
    rate: &CaptureFrameRate,
    transition: &Mutex<()>,
    demand: &Mutex<CadenceDemandState>,
    base_frame_rate: u32,
    paused: impl FnOnce() -> bool,
    apply: impl FnOnce(u32) -> Result<(), String>,
) -> Result<CadenceRetry, String> {
    if rate.applied() == Some(rate.target()) {
        return Ok(CadenceRetry::NotNeeded);
    }
    let _transition = match transition.try_lock() {
        Ok(guard) => guard,
        Err(std::sync::TryLockError::Poisoned(guard)) => guard.into_inner(),
        Err(std::sync::TryLockError::WouldBlock) => return Ok(CadenceRetry::Busy),
    };
    let target = demand
        .lock()
        .map_err(|error| error.to_string())?
        .target_frame_rate(base_frame_rate);
    if rate.applied() == Some(target) {
        rate.set_target(target);
        return Ok(CadenceRetry::NotNeeded);
    }
    if paused() {
        return Ok(CadenceRetry::Paused);
    }
    apply(target)?;
    Ok(CadenceRetry::Updated)
}

/// Which explicit consumers need the shared producer faster than its base
/// rate, and how fast. Owners are idempotent: a duplicate acquire or a stale
/// release changes nothing.
#[derive(Debug, Default)]
struct CadenceDemandState {
    owners: BTreeMap<String, u32>,
}

impl CadenceDemandState {
    /// Record an owner's demand. Returns false when the owner already held one.
    fn acquire(&mut self, owner: &str, frame_rate: u32) -> bool {
        if self.owners.contains_key(owner) {
            return false;
        }
        self.owners.insert(owner.to_string(), frame_rate);
        true
    }

    fn rollback_acquire(&mut self, owner: &str) {
        self.owners.remove(owner);
    }

    /// Drop an owner's demand. Returns false for an owner that held none.
    fn release(&mut self, owner: &str) -> bool {
        self.owners.remove(owner).is_some()
    }

    fn has_demand(&self) -> bool {
        !self.owners.is_empty()
    }

    /// The rate the producer should run at: the fastest demand, never slower
    /// than the producer's own base rate.
    fn target_frame_rate(&self, base_frame_rate: u32) -> u32 {
        self.owners
            .values()
            .copied()
            .fold(base_frame_rate, u32::max)
    }
}

/// Live cadence control for one custom ScreenCaptureKit producer. Passive
/// Rewind starts it at its own base rate; an explicit Clip attached to the
/// producer demands its rate before its countdown ends and releases it when
/// its interval closes. The `transition` lock orders cadence changes against
/// pause/resume and watchdog rebuilds, which read the same shared rate.
#[derive(Clone)]
pub(crate) struct CustomCaptureCadence {
    stream: Arc<Mutex<SCStream>>,
    configuration: Arc<Mutex<SCStreamConfiguration>>,
    frame_rate: Arc<CaptureFrameRate>,
    transition: Arc<Mutex<()>>,
    demand: Arc<Mutex<CadenceDemandState>>,
    watch: Arc<CaptureWatch>,
    base_frame_rate: u32,
}

impl CustomCaptureCadence {
    pub(crate) fn acquire(&self, owner: &str, frame_rate: u32) -> Result<(), String> {
        if owner.trim().is_empty() {
            return Err("capture cadence owner cannot be empty".into());
        }
        let _transition = self
            .transition
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        let mut demand = self.demand.lock().map_err(|error| error.to_string())?;
        if !demand.acquire(owner, frame_rate) {
            return Ok(());
        }
        let target = demand.target_frame_rate(self.base_frame_rate);
        if let Err(error) = self.apply_locked(target) {
            demand.rollback_acquire(owner);
            self.frame_rate
                .set_target(demand.target_frame_rate(self.base_frame_rate));
            return Err(error);
        }
        Ok(())
    }

    /// Whether any explicit consumer holds a demand. Never blocks: a demand
    /// lock held elsewhere is mid-acquire or mid-release, and counts as held.
    pub(crate) fn has_demand(&self) -> bool {
        match self.demand.try_lock() {
            Ok(demand) => demand.has_demand(),
            Err(std::sync::TryLockError::WouldBlock) => true,
            Err(std::sync::TryLockError::Poisoned(demand)) => demand.into_inner().has_demand(),
        }
    }

    pub(crate) fn release(&self, owner: &str) -> Result<(), String> {
        let _transition = self
            .transition
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        let mut demand = self.demand.lock().map_err(|error| error.to_string())?;
        if !demand.release(owner) {
            return Ok(());
        }
        self.apply_locked(demand.target_frame_rate(self.base_frame_rate))
    }

    /// Retry a live update that failed, such as the downshift to the passive
    /// rate when the last Clip released. Screen Memory calls this once per
    /// segment rotation, while holding its own transition lock.
    pub(crate) fn retry_unapplied_target(&self) -> Result<CadenceRetry, String> {
        retry_cadence_target(
            &self.frame_rate,
            &self.transition,
            &self.demand,
            self.base_frame_rate,
            || self.watch.is_paused(),
            |target| self.apply_locked(target),
        )
    }

    /// Move the live stream to `target`. A failed update leaves the applied
    /// rate unknown, so the next acquire or release updates the stream again.
    fn apply_locked(&self, target: u32) -> Result<(), String> {
        let previous = self.frame_rate.applied().map_or_else(
            || "unknown".to_string(),
            |frame_rate| frame_rate.to_string(),
        );
        let outcome = apply_cadence_target(
            &self.frame_rate,
            target,
            self.watch.is_paused(),
            || {
                let stream = self
                    .stream
                    .lock()
                    .map_err(|error| format!("capture cadence stream lock failed: {error}"))?;
                let mut configuration = self.configuration.lock().map_err(|error| {
                    format!("capture cadence configuration lock failed: {error}")
                })?;
                configuration.set_fps(native_stream_frame_rate(target));
                stream.update_configuration(&configuration).map_err(|error| {
                format!(
                    "capture-profile-update-failed requested_fps={target} previous_fps={previous}: {error:?}"
                )
            })
            },
        );
        match outcome {
            Ok(CadenceApply::Unchanged) => {}
            Ok(CadenceApply::DeferredWhilePaused) => {
                crate::logfile::diagnostic(&format!(
                    "[capture-profile] applied fps={target} previous_fps={previous} base_fps={} paused=true",
                    self.base_frame_rate
                ));
            }
            Ok(CadenceApply::Updated) => {
                crate::logfile::diagnostic(&format!(
                    "[capture-profile] applied fps={target} previous_fps={previous} base_fps={}",
                    self.base_frame_rate
                ));
            }
            Err(error) => {
                crate::logfile::diagnostic(&format!(
                    "[capture-profile] code={error} applied_fps=unknown"
                ));
                return Err(error);
            }
        }
        Ok(())
    }
}

#[cfg(target_os = "macos")]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum WatchdogInstallDecision {
    Install,
    Retry,
    Finalize,
    Exit,
}

#[cfg(target_os = "macos")]
fn watchdog_install_decision(
    shutting_down: bool,
    appends_closed: bool,
    paused: bool,
    user_stopped: bool,
    handler_is_current: bool,
) -> WatchdogInstallDecision {
    if shutting_down {
        WatchdogInstallDecision::Exit
    } else if appends_closed {
        WatchdogInstallDecision::Finalize
    } else if paused || user_stopped || !handler_is_current {
        WatchdogInstallDecision::Retry
    } else {
        WatchdogInstallDecision::Install
    }
}

pub(super) fn emit_capture_recorder_stop(app: &AppHandle, recording_id: Option<&str>) {
    if let Some(recording_id) = recording_id {
        let _ = app.emit(
            "clips:recorder-stop",
            serde_json::json!({ "recordingId": recording_id }),
        );
    } else {
        let _ = app.emit("clips:recorder-stop", ());
    }
}

pub(crate) struct CustomCaptureResume {
    stream: Arc<Mutex<SCStream>>,
    configuration: Arc<Mutex<SCStreamConfiguration>>,
    handler: CustomScreenCaptureOutputHandler,
    watch: Arc<CaptureWatch>,
    params: RestartParams,
    transition: Arc<Mutex<()>>,
}

impl CustomCaptureResume {
    pub(crate) fn pause(&self) -> Result<(), String> {
        let _transition = self
            .transition
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        self.watch.set_paused(true);
        let guard = match self.stream.lock() {
            Ok(guard) => guard,
            Err(error) => {
                self.watch.set_paused(false);
                return Err(format!("capture pause stream lock failed: {error}"));
            }
        };
        if let Err(error) = guard.stop_capture() {
            self.watch.set_paused(false);
            return Err(format!("capture pause stop_capture failed: {error:?}"));
        }
        drop(guard);
        self.handler.invalidate_stream();
        eprintln!("[mixer] capture paused; source stream stopped, writer/file kept open");
        Ok(())
    }

    pub(crate) fn resume(&self, paused_for: Duration) -> Result<(), String> {
        let _transition = self
            .transition
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        let writer = &self.handler.writer;
        let prev_offset = writer.pause_offset();

        let replacement_handler = self.handler.replacement_stream();
        let built_frame_rate = self.params.frame_rate();
        let (new_stream, new_configuration) =
            build_custom_scstream(&self.params, &replacement_handler, &self.watch, None)?;

        writer.set_pause_offset(prev_offset + paused_for.as_secs_f64());
        if let Err(err) = new_stream.start_capture() {
            writer.set_pause_offset(prev_offset);
            return Err(format!("resume start_capture failed: {err:?}"));
        }

        let mut stream = match self.stream.lock() {
            Ok(stream) => stream,
            Err(error) => {
                let _ = new_stream.stop_capture();
                writer.set_pause_offset(prev_offset);
                return Err(format!("capture resume stream lock failed: {error}"));
            }
        };
        let mut configuration = match self.configuration.lock() {
            Ok(configuration) => configuration,
            Err(error) => {
                let _ = new_stream.stop_capture();
                writer.set_pause_offset(prev_offset);
                return Err(format!("capture resume configuration lock failed: {error}"));
            }
        };
        let _ = stream.stop_capture();
        *stream = new_stream;
        *configuration = new_configuration;
        self.params.frame_rate.mark_applied(built_frame_rate);
        let _ = self.watch.take_stream_stopped();
        self.watch.note_activity();
        self.watch.set_paused(false);
        eprintln!(
            "[mixer] capture resumed; fresh stream spliced onto same writer (paused {}ms)",
            paused_for.as_millis()
        );
        Ok(())
    }
}

struct CustomCaptureStreamDelegate {
    watch: Arc<CaptureWatch>,
}

impl SCStreamDelegateTrait for CustomCaptureStreamDelegate {
    fn did_stop_with_error(&self, error: SCError) {
        if error.stream_error_code()
            == Some(screencapturekit::error::SCStreamErrorCode::UserStopped)
        {
            eprintln!("[mixer] capture stopped by the user via macOS");
            self.watch.note_user_stopped();
            return;
        }
        let reason = format!("ScreenCaptureKit stream stopped with error: {error}");
        eprintln!("[mixer] {reason}");
        self.watch.note_stream_stopped(reason);
    }

    fn stream_did_stop(&self, error: Option<String>) {
        let detail = error.unwrap_or_else(|| "no detail".to_string());
        let reason = format!("ScreenCaptureKit stream stopped: {detail}");
        eprintln!("[mixer] {reason}");
        self.watch.note_stream_stopped(reason);
    }
}

fn build_custom_scstream(
    params: &RestartParams,
    handler: &CustomScreenCaptureOutputHandler,
    watch: &Arc<CaptureWatch>,
    prefetched_content: Option<SCShareableContent>,
) -> Result<(SCStream, SCStreamConfiguration), String> {
    let content = match prefetched_content {
        Some(content) => content,
        None => SCShareableContent::get()
            .map_err(|e| format!("shareable content lookup failed: {e:?}"))?,
    };
    let window = params.target_window_id.and_then(|id| {
        content
            .windows()
            .into_iter()
            .find(|candidate| candidate.window_id() == id)
    });
    if params.target_window_id.is_some() && window.is_none() {
        return Err("The selected window is no longer available.".to_string());
    }
    let displays = content.displays();
    let display = if window.is_none() {
        Some(select_capture_display(
            &displays,
            |display| display.display_id(),
            params.target_display_id,
            params.require_target_display,
        )?)
    } else {
        None
    };
    let (source_width, source_height) = if let Some(window) = window.as_ref() {
        params.target_window_dimensions.unwrap_or_else(|| {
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
        region_source_rect(params.capture_region, source_width, source_height)?
    };
    let (filter, window_source_rect) = if let Some(window) = window.as_ref() {
        super::selected_window_capture_filter(&content, window, params.include_camera_overlay)?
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

    let selected_mic = if params.include_audio {
        resolve_microphone_capture_device(
            params.mic_device_id.as_deref(),
            params.mic_device_label.as_deref(),
        )?
    } else {
        None
    };

    let mut config = fixed_output_stream_configuration(params.width, params.height)
        .with_fps(native_stream_frame_rate(params.frame_rate()))
        .with_queue_depth(8)
        .with_shows_cursor(true)
        .with_captures_audio(params.capture_system_audio)
        .with_captures_microphone(params.include_audio)
        .with_excludes_current_process_audio(true)
        .with_sample_rate(48000)
        .with_channel_count(2);
    config.set_pixel_format(screencapturekit::stream::configuration::PixelFormat::YCbCr_420v);
    if let Some(rect) = window_source_rect
        .map(|geometry| geometry.source_rect)
        .or_else(|| region_rect.map(|(rect, _, _)| rect))
    {
        config.set_source_rect(rect);
    }
    if let Some(device) = selected_mic.as_ref() {
        crate::logfile::diagnostic(&format!(
            "[capture-health] microphone selected: {} ({})",
            device.name, device.id
        ));
        config.set_microphone_capture_device_id(&device.id);
    }
    config.set_stream_name(Some("Clips custom full-screen recording"));

    let delegate = CustomCaptureStreamDelegate {
        watch: Arc::clone(watch),
    };
    let mut stream = SCStream::new_with_delegate(&filter, &config, delegate);
    stream.add_output_handler(handler.clone(), SCStreamOutputType::Screen);
    if params.capture_system_audio {
        stream.add_output_handler(handler.clone(), SCStreamOutputType::Audio);
    }
    if params.include_audio {
        stream.add_output_handler(handler.clone(), SCStreamOutputType::Microphone);
    }
    Ok((stream, config))
}

fn await_segmented_capture_readiness(
    stream: &SCStream,
    writer: &CustomScreenCaptureWriter,
    watch: &CaptureWatch,
    requested_system_audio: bool,
    requested_microphone: bool,
) -> Result<(), String> {
    let sample_deadline = Instant::now() + CAPTURE_FIRST_SAMPLE_TIMEOUT;
    while Instant::now() < sample_deadline {
        if let Some(error) = watch.take_stream_stopped() {
            return Err(error);
        }
        if let Some(error) = writer.failure() {
            return Err(error);
        }
        let (_, usable_screen, _, _) = watch.sample_counts();
        if usable_screen > 0 && writer.is_started() {
            break;
        }
        std::thread::sleep(Duration::from_millis(25));
    }

    let (screen, usable_screen, system, mic) = watch.sample_counts();
    if usable_screen == 0 || !writer.is_started() {
        let _ = stream.stop_capture();
        let finish_error = writer.finish(true).err();
        return Err(format!(
            "capture startup timed out before the first usable video sample/writer session (screen={screen}, usable_screen={usable_screen}, system_audio={system}, microphone={mic}){}",
            finish_error
                .map(|error| format!("; writer: {error}"))
                .unwrap_or_default()
        ));
    }

    let fragment_deadline = Instant::now() + CAPTURE_FIRST_FRAGMENT_TIMEOUT;
    loop {
        if let Some(error) = watch.take_stream_stopped() {
            return Err(error);
        }
        if let Some(error) = writer.failure() {
            return Err(error);
        }
        // A failed segment write won't recover, so fail the start without waiting.
        if writer.segment_failure().is_some() {
            break;
        }
        let progress = writer.segment_progress();
        if progress.has_media() {
            crate::logfile::diagnostic(&format!(
                "[capture-health] segmented capture ready: {} bytes, {} media fragment(s)",
                progress.bytes_written, progress.media_fragments
            ));
            return Ok(());
        }
        // A closing frame that lands near the deadline still gets its full window.
        let wait_until = writer
            .first_fragment_closing_frame_at()
            .map_or(fragment_deadline, |at| {
                fragment_deadline.max(at + FIRST_FRAGMENT_LATENCY)
            });
        if Instant::now() >= wait_until {
            break;
        }
        std::thread::sleep(Duration::from_millis(25));
    }

    let (screen, usable_screen, system, mic) = watch.sample_counts();
    let progress = writer.segment_progress();
    let frames_past_first_segment = writer.video_frames_past_first_segment();
    let closing_frame_age = writer
        .first_fragment_closing_frame_at()
        .map(|at| at.elapsed());
    let segment_failure = writer.segment_failure();
    if segment_failure.is_none()
        && first_fragment_awaits_screen_changes(frames_past_first_segment, closing_frame_age)
    {
        crate::logfile::diagnostic(&format!(
            "[capture-health] segmented capture ready before its first media fragment ({frames_past_first_segment} video frame(s) offered after the first segment boundary, closing frame {}; screen={screen}, usable_screen={usable_screen}); the fragment follows when the screen changes or the capture stops, and the watchdog checks it until then",
            describe_closing_frame(closing_frame_age)
        ));
        writer.await_first_fragment_after_startup();
        return Ok(());
    }
    let _ = stream.stop_capture();
    let finish_error = writer.finish(true).err();
    let reason = match segment_failure {
        Some(error) => format!("failed on segment output: {error}"),
        None => String::from("timed out waiting for the first fragmented-media bytes"),
    };
    Err(format!(
        "capture startup {reason} (screen={screen}, usable_screen={usable_screen}, system_audio={system}, microphone={mic}, requested_system_audio={requested_system_audio}, requested_microphone={requested_microphone}, initialization={}, media_fragments={}, bytes={}, video_frames_past_first_segment={frames_past_first_segment}, closing_frame={}){}",
        progress.has_initialization,
        progress.media_fragments,
        progress.bytes_written,
        describe_closing_frame(closing_frame_age),
        finish_error
            .map(|error| format!("; writer: {error}"))
            .unwrap_or_default()
    ))
}

// Once the writer has accepted its closing frame, it gets the latency window to
// emit the fragment, however many frames it dropped before. Until then, being
// offered so many frames means a backed-up writer is dropping them. Anything less
// means the screen hasn't changed enough yet.
fn first_fragment_awaits_screen_changes(
    video_frames_past_first_segment: u64,
    closing_frame_age: Option<Duration>,
) -> bool {
    match closing_frame_age {
        Some(age) => age < FIRST_FRAGMENT_LATENCY,
        None => video_frames_past_first_segment < FIRST_FRAGMENT_STUCK_OFFERED_FRAMES,
    }
}

fn describe_closing_frame(closing_frame_age: Option<Duration>) -> String {
    closing_frame_age
        .map(|age| format!("{}ms ago", age.as_millis()))
        .unwrap_or_else(|| "none".to_string())
}

fn spawn_capture_watchdog(
    app: AppHandle,
    stream: Arc<Mutex<SCStream>>,
    writer: CustomScreenCaptureWriter,
    handler: CustomScreenCaptureOutputHandler,
    watch: Arc<CaptureWatch>,
    recording_enabled: Arc<AtomicBool>,
    shutdown: Arc<AtomicBool>,
    configuration: Arc<Mutex<SCStreamConfiguration>>,
    params: RestartParams,
    transition: Arc<Mutex<()>>,
) {
    std::thread::spawn(move || {
        let mut restart_streak: u32 = 0;
        let mut cooldown_until: Option<Instant> = None;
        let mut geometry_error: Option<String> = None;
        let mut consecutive_geometry_errors = 0;
        let mut last_geometry = None;
        let mut watchdog_fatal_error: Option<String> = None;

        loop {
            std::thread::sleep(CAPTURE_WATCHDOG_POLL);
            if shutdown.load(Ordering::SeqCst) {
                return;
            }
            if writer.appends_closed.load(Ordering::SeqCst) {
                if shutdown.load(Ordering::SeqCst) {
                    return;
                }
                let failure = match (watchdog_fatal_error.take(), writer.failure()) {
                    (Some(error), Some(writer_error)) => format!("{error}; writer: {writer_error}"),
                    (Some(error), None) => error,
                    (None, writer_error) => {
                        writer_error.unwrap_or_else(|| "unknown writer failure".to_string())
                    }
                };
                eprintln!(
                    "[mixer] capture failed without a stop request ({failure}); finalizing partial recording"
                );
                crate::logfile::diagnostic(&format!(
                    "[capture-health] capture closed unexpectedly; finalizing partial recording: {failure}"
                ));
                crate::logfile::diagnostic(&format!(
                    "[capture-health] append stats at failure — {}",
                    writer.append_stats_summary()
                ));
                {
                    let guard = stream.lock().unwrap_or_else(|error| {
                        eprintln!(
                            "[mixer] capture watchdog stream lock failed during finalization: {error}"
                        );
                        error.into_inner()
                    });
                    let _ = guard.stop_capture();
                }
                if params.emit_recorder_stop {
                    emit_capture_recorder_stop(&app, params.recording_id.as_deref());
                }
                return;
            }
            // The reason stays here rather than in the writer, whose lock may be
            // what failed.
            if let Some(error) = writer.output_failure_after_startup() {
                watchdog_fatal_error = Some(error);
                writer.appends_closed.store(true, Ordering::SeqCst);
                continue;
            }
            if !recording_enabled.load(Ordering::SeqCst) || !writer.started.load(Ordering::SeqCst) {
                continue;
            }

            if watch.user_stopped() {
                {
                    let guard = stream.lock().unwrap_or_else(|error| {
                        eprintln!(
                            "[mixer] capture watchdog stream lock failed after user stop: {error}"
                        );
                        error.into_inner()
                    });
                    let _ = guard.stop_capture();
                }
                if params.emit_recorder_stop {
                    eprintln!("[mixer] user stopped capture via macOS; emitting recorder stop");
                    emit_capture_recorder_stop(&app, params.recording_id.as_deref());
                } else {
                    eprintln!("[mixer] user stopped Screen Memory capture via macOS");
                }
                return;
            }

            if watch.is_paused() {
                restart_streak = 0;
                cooldown_until = None;
                continue;
            }

            if params.include_camera_overlay {
                if let Some(target_window_id) = params.target_window_id {
                    match super::refresh_selected_window_camera_capture(
                        &app,
                        &stream,
                        &configuration,
                        target_window_id,
                        params.alignment_generation,
                        || {
                            !shutdown.load(Ordering::SeqCst)
                                && !watch.is_paused()
                                && !watch.user_stopped()
                        },
                        &mut last_geometry,
                    ) {
                        Ok(true) => {
                            geometry_error = None;
                            consecutive_geometry_errors = 0;
                        }
                        Ok(false) => continue,
                        Err(error) => {
                            if shutdown.load(Ordering::SeqCst) {
                                return;
                            }
                            if watch.is_paused() || watch.user_stopped() {
                                continue;
                            }
                            if geometry_error.as_ref() != Some(&error) {
                                eprintln!(
                                    "[mixer] selected-window camera geometry refresh failed: {error}"
                                );
                                geometry_error = Some(error);
                            }
                            consecutive_geometry_errors += 1;
                            if consecutive_geometry_errors >= 5 {
                                eprintln!(
                                    "[mixer] selected-window camera geometry did not recover after {consecutive_geometry_errors} attempts; finalizing the partial recording"
                                );
                                writer.appends_closed.store(true, Ordering::SeqCst);
                                continue;
                            }
                        }
                    }
                }
            }

            if let Some(until) = cooldown_until {
                if Instant::now() < until {
                    continue;
                }
                cooldown_until = None;
                if watch.since_activity() < CAPTURE_STALL_TIMEOUT {
                    restart_streak = 0;
                    continue;
                }
            }

            let reported_stop = watch.take_stream_stopped();
            let stalled = watch.since_activity() >= CAPTURE_STALL_TIMEOUT;
            if reported_stop.is_none() && !stalled {
                restart_streak = 0;
                continue;
            }

            let reason = reported_stop.unwrap_or_else(|| {
                format!(
                    "no capture frames for {:?} (display may have moved to another Space)",
                    watch.since_activity()
                )
            });
            restart_streak += 1;
            if restart_streak > CAPTURE_MAX_RESTARTS {
                eprintln!(
                    "[mixer] capture interrupted ({reason}) and did not recover after {CAPTURE_MAX_RESTARTS} restarts; finalizing partial recording"
                );
                writer.appends_closed.store(true, Ordering::SeqCst);
                {
                    let guard = stream.lock().unwrap_or_else(|error| {
                        eprintln!(
                            "[mixer] capture watchdog stream lock failed after restart limit: {error}"
                        );
                        error.into_inner()
                    });
                    let _ = guard.stop_capture();
                }
                if params.emit_recorder_stop {
                    emit_capture_recorder_stop(&app, params.recording_id.as_deref());
                }
                return;
            }

            eprintln!(
                "[mixer] capture interrupted ({reason}); rebuilding stream (attempt {restart_streak}/{CAPTURE_MAX_RESTARTS})"
            );

            // A rebuild reads the producer's current cadence, so a cadence
            // change must not land between the old stream stopping and the
            // replacement being installed.
            let _transition = transition.lock().unwrap_or_else(|error| error.into_inner());
            let built_frame_rate = params.frame_rate();
            let replacement_handler = handler.replacement_stream();
            {
                let guard = stream.lock().unwrap_or_else(|error| {
                    eprintln!(
                        "[mixer] capture watchdog stream lock failed before rebuild: {error}"
                    );
                    error.into_inner()
                });
                let _ = guard.stop_capture();
            }
            if shutdown.load(Ordering::SeqCst) {
                return;
            }
            if writer.appends_closed.load(Ordering::SeqCst) {
                continue;
            }

            let alignment_result = if params.include_camera_overlay {
                params.target_window_id.map_or(Ok(()), |target_window_id| {
                    let state = app.state::<super::NativeFullscreenRecordingState>();
                    super::align_camera_bubble_to_selected_window_while(
                        &app,
                        &state,
                        target_window_id,
                        params.alignment_generation,
                        super::RestoreRetryBehavior::Preserve,
                        || {
                            !shutdown.load(Ordering::SeqCst)
                                && !watch.is_paused()
                                && !watch.user_stopped()
                        },
                    )
                })
            } else {
                Ok(())
            };
            match alignment_result.and_then(|()| {
                if shutdown.load(Ordering::SeqCst) || watch.is_paused() || watch.user_stopped() {
                    return Err("Recording stopped while rebuilding the capture stream.".into());
                }
                build_custom_scstream(&params, &replacement_handler, &watch, None).and_then(
                    |(stream, configuration)| {
                        stream
                            .start_capture()
                            .map(|()| (stream, configuration))
                            .map_err(|e| format!("start_capture failed: {e:?}"))
                    },
                )
            }) {
                Ok((new_stream, new_configuration)) => {
                    let mut pending_stream = Some(new_stream);
                    let decision = match stream.lock() {
                        Ok(mut guard) => match configuration.lock() {
                            Ok(mut configuration_guard) => {
                                let decision = watchdog_install_decision(
                                    shutdown.load(Ordering::SeqCst),
                                    writer.appends_closed.load(Ordering::SeqCst),
                                    watch.is_paused(),
                                    watch.user_stopped(),
                                    replacement_handler.is_current(),
                                );
                                if decision == WatchdogInstallDecision::Install {
                                    *guard = pending_stream
                                        .take()
                                        .expect("pending watchdog stream is available");
                                    *configuration_guard = new_configuration;
                                    params.frame_rate.mark_applied(built_frame_rate);
                                }
                                decision
                            }
                            Err(error) => {
                                watchdog_fatal_error = Some(format!(
                                    "capture watchdog configuration lock failed: {error}"
                                ));
                                WatchdogInstallDecision::Finalize
                            }
                        },
                        Err(error) => {
                            watchdog_fatal_error =
                                Some(format!("capture watchdog stream lock failed: {error}"));
                            WatchdogInstallDecision::Finalize
                        }
                    };
                    if decision != WatchdogInstallDecision::Install {
                        if let Some(stream) = pending_stream {
                            let _ = stream.stop_capture();
                        }
                        match decision {
                            WatchdogInstallDecision::Retry => continue,
                            WatchdogInstallDecision::Finalize => {
                                writer.appends_closed.store(true, Ordering::SeqCst);
                                continue;
                            }
                            WatchdogInstallDecision::Exit => return,
                            WatchdogInstallDecision::Install => unreachable!(),
                        }
                    }
                    let _ = watch.take_stream_stopped();
                    cooldown_until = Some(Instant::now() + CAPTURE_STALL_TIMEOUT);
                    eprintln!("[mixer] capture stream rebuilt; waiting for frames");
                }
                Err(err) => {
                    eprintln!("[mixer] capture rebuild failed: {err}");
                    cooldown_until = Some(Instant::now() + CAPTURE_WATCHDOG_POLL);
                }
            }
        }
    });
}

pub(crate) fn start_custom_screencapturekit_backend_at(
    app: &AppHandle,
    output_path: &Path,
    include_audio: bool,
    capture_system_audio: bool,
    recording_id: Option<&str>,
    include_camera_overlay: bool,
    alignment_generation: u64,
    mic_device_id: Option<&str>,
    mic_device_label: Option<&str>,
    target_display_id: Option<u32>,
    target_window_id: Option<u32>,
    target_window_dimensions: Option<(u32, u32)>,
    capture_region: Option<NativeCaptureRegion>,
    max_long_edge: u32,
    defer_recording_output: bool,
    force_segmented_output: bool,
    emit_recorder_stop: bool,
    live_upload_enabled: bool,
    prefetched_content: Option<SCShareableContent>,
    frame_rate: u32,
    require_target_display: bool,
) -> Result<(NativeFullscreenBackend, Option<u32>, Option<u32>), String> {
    eprintln!("[clips-tray] starting custom screen capture backend");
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

    let params = RestartParams {
        recording_id: recording_id.map(str::to_string),
        include_audio,
        capture_system_audio,
        include_camera_overlay,
        emit_recorder_stop,
        mic_device_id: mic_device_id.map(str::to_string),
        mic_device_label: mic_device_label.map(str::to_string),
        target_display_id,
        require_target_display,
        target_window_id,
        target_window_dimensions,
        alignment_generation,
        capture_region,
        width,
        height,
        frame_rate: Arc::new(CaptureFrameRate::new(frame_rate)),
    };

    let output = if force_segmented_output {
        CustomWriterOutput::RewindCmaf
    } else {
        CustomWriterOutput::Standard
    };
    let mix_live = live_audio_mixing_enabled(output, include_audio, capture_system_audio);
    let voice_cleanup_enabled = crate::config::feature_config(app).voice_cleanup_enabled;
    let audio_producer = (include_audio || capture_system_audio)
        .then(|| {
            crate::capture_audio_bus::AudioProducer::register(
                crate::capture_audio_bus::AudioSources::new(include_audio, capture_system_audio),
            )
        })
        .transpose()?;
    let writer = CustomScreenCaptureWriter::new(
        output_path,
        width,
        height,
        capture_system_audio,
        include_audio,
        mix_live,
        voice_cleanup_enabled,
        output,
        live_upload_enabled,
        audio_producer,
        frame_rate,
    )?;
    let recording_enabled = Arc::new(AtomicBool::new(!defer_recording_output));
    let clip_sink = Arc::new(Mutex::new(None));
    let mic_ready = include_audio.then(|| Arc::new(AtomicBool::new(false)));
    let watch = Arc::new(CaptureWatch::with_effective_fps(force_segmented_output));
    let handler = CustomScreenCaptureOutputHandler {
        app: app.clone(),
        writer: writer.clone(),
        stream_generation: 0,
        active_stream_generation: Arc::new(AtomicU64::new(0)),
        callback_admission: Arc::new(RwLock::new(())),
        clip_sink: Arc::clone(&clip_sink),
        recording_enabled: Arc::clone(&recording_enabled),
        mic_ready: mic_ready.clone(),
        mic_meter: Arc::new(spawn_mic_meter(app.clone())),
        watch: Arc::clone(&watch),
    };

    let (stream, configuration) = build_custom_scstream(&params, &handler, &watch, Some(content))?;
    if let Err(err) = stream.start_capture() {
        let _ = std::fs::remove_file(output_path);
        return Err(format!("custom capture start failed: {err:?}"));
    }
    crate::logfile::diagnostic(&format!(
        "[capture-health] ScreenCaptureKit start_capture returned success: system_audio={capture_system_audio} microphone={include_audio} segmented={force_segmented_output} deferred={defer_recording_output}"
    ));
    if force_segmented_output && !defer_recording_output {
        if let Err(error) = await_segmented_capture_readiness(
            &stream,
            &writer,
            &watch,
            capture_system_audio,
            include_audio,
        ) {
            let _ = std::fs::remove_file(output_path);
            let _ = std::fs::remove_file(audio_sidecar_path(output_path, "system"));
            let _ = std::fs::remove_file(audio_sidecar_path(output_path, "microphone"));
            crate::logfile::diagnostic(&format!(
                "[capture-health] segmented capture readiness failed: {error}"
            ));
            return Err(error);
        }
    }
    eprintln!(
        "[clips-tray] custom ScreenCaptureKit recording started: {width}x{height} @ {frame_rate}fps from {capture_width}x{capture_height} (display {source_width}x{source_height}), mic={include_audio} system_audio={capture_system_audio} deferred_output={defer_recording_output}"
    );

    let stream = Arc::new(Mutex::new(stream));
    let configuration = Arc::new(Mutex::new(configuration));
    let watchdog_shutdown = Arc::new(AtomicBool::new(false));
    let cadence_transition = Arc::new(Mutex::new(()));
    let cadence = CustomCaptureCadence {
        stream: Arc::clone(&stream),
        configuration: Arc::clone(&configuration),
        frame_rate: Arc::clone(&params.frame_rate),
        transition: Arc::clone(&cadence_transition),
        demand: Arc::new(Mutex::new(CadenceDemandState::default())),
        watch: Arc::clone(&watch),
        base_frame_rate: frame_rate,
    };
    let resume = CustomCaptureResume {
        stream: Arc::clone(&stream),
        configuration: Arc::clone(&configuration),
        handler: handler.clone(),
        watch: Arc::clone(&watch),
        params: params.clone(),
        transition: Arc::clone(&cadence_transition),
    };
    spawn_capture_watchdog(
        app.clone(),
        Arc::clone(&stream),
        writer.clone(),
        handler,
        Arc::clone(&watch),
        Arc::clone(&recording_enabled),
        Arc::clone(&watchdog_shutdown),
        Arc::clone(&configuration),
        params,
        cadence_transition,
    );

    Ok((
        NativeFullscreenBackend::CustomScreenCaptureKit {
            stream,
            writer,
            mic_ready,
            recording_enabled,
            watchdog_shutdown,
            resume,
            clip_sink,
            cadence,
        },
        Some(width),
        Some(height),
    ))
}

#[cfg(test)]
mod fragment_fence_tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    fn path(label: &str) -> PathBuf {
        static NEXT: AtomicU64 = AtomicU64::new(0);
        std::env::temp_dir().join(format!(
            "clips-fragment-fence-{label}-{}-{}.mp4",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ))
    }

    fn remove(paths: &[&Path]) {
        for path in paths {
            let _ = std::fs::remove_file(path);
        }
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn watchdog_retries_transient_install_rejections() {
        assert_eq!(
            watchdog_install_decision(false, false, false, false, false),
            WatchdogInstallDecision::Retry,
            "a stale replacement handler must leave the watchdog alive"
        );
        assert_eq!(
            watchdog_install_decision(false, false, true, false, true),
            WatchdogInstallDecision::Retry
        );
        assert_eq!(
            watchdog_install_decision(false, false, false, true, true),
            WatchdogInstallDecision::Retry
        );
        assert_eq!(
            watchdog_install_decision(true, false, false, false, true),
            WatchdogInstallDecision::Exit
        );
        assert_eq!(
            watchdog_install_decision(false, true, false, false, true),
            WatchdogInstallDecision::Finalize
        );
        assert_eq!(
            watchdog_install_decision(false, false, false, false, true),
            WatchdogInstallDecision::Install
        );
    }

    #[test]
    fn caches_init_and_replays_it_for_each_fenced_file() {
        let first = path("init-first");
        let second = path("init-second");
        let sink = SegmentSink::create(&first).unwrap();
        sink.append(b"INIT", AV_ASSET_WRITER_SEGMENT_TYPE_INITIALIZATION, None);
        sink.append(b"M0", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(0.0));
        let fence = sink.fence(second.clone()).unwrap();
        sink.append(b"M1", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(1.0));
        let closed = fence.wait(Duration::from_secs(1)).unwrap();
        assert_eq!(closed.path, first);
        sink.append(b"M2", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(2.0));
        assert_eq!(std::fs::read(&first).unwrap(), b"INITM0");
        assert_eq!(std::fs::read(&second).unwrap(), b"INITM1M2");
        remove(&[&first, &second]);
    }

    #[test]
    fn routes_each_media_fragment_exactly_once() {
        let first = path("once-first");
        let second = path("once-second");
        let sink = SegmentSink::create(&first).unwrap();
        sink.append(b"I", AV_ASSET_WRITER_SEGMENT_TYPE_INITIALIZATION, None);
        sink.append(b"A", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(0.0));
        let fence = sink.fence(second.clone()).unwrap();
        sink.append(b"B", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(1.0));
        sink.append(b"C", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(2.0));
        assert_eq!(
            fence.wait(Duration::from_secs(1)).unwrap().media_fragments,
            1
        );
        assert_eq!(std::fs::read(&first).unwrap(), b"IA");
        assert_eq!(std::fs::read(&second).unwrap(), b"IBC");
        remove(&[&first, &second]);
    }

    #[test]
    fn repeated_fences_complete_in_fragment_order() {
        let first = path("order-first");
        let second = path("order-second");
        let third = path("order-third");
        let sink = SegmentSink::create(&first).unwrap();
        sink.append(b"I", AV_ASSET_WRITER_SEGMENT_TYPE_INITIALIZATION, None);
        sink.append(b"Z", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(0.0));
        let one = sink.fence(second.clone()).unwrap();
        let two = sink.fence(third.clone()).unwrap();
        sink.append(b"A", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(1.0));
        assert_eq!(one.wait(Duration::from_secs(1)).unwrap().sequence, 0);
        sink.append(b"B", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(2.0));
        assert_eq!(two.wait(Duration::from_secs(1)).unwrap().sequence, 1);
        assert_eq!(std::fs::read(&first).unwrap(), b"IZ");
        assert_eq!(std::fs::read(&second).unwrap(), b"IA");
        assert_eq!(std::fs::read(&third).unwrap(), b"IB");
        remove(&[&first, &second, &third]);
    }

    #[test]
    fn fence_creation_failure_fails_closed() {
        let first = path("error-first");
        let directory = std::env::temp_dir();
        let sink = SegmentSink::create(&first).unwrap();
        sink.append(b"I", AV_ASSET_WRITER_SEGMENT_TYPE_INITIALIZATION, None);
        sink.append(b"Z", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(0.0));
        let fence = sink.fence(directory).unwrap();
        sink.append(b"A", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(1.0));
        assert!(fence.wait(Duration::from_secs(1)).is_err());
        assert!(sink.failure().is_some());
        remove(&[&first]);
    }

    #[test]
    fn forced_segmented_rewind_disables_live_mix_for_selectable_sidecars() {
        assert!(segmented_output_enabled(
            CustomWriterOutput::RewindCmaf,
            false
        ));
        assert!(!live_audio_mixing_enabled(
            CustomWriterOutput::RewindCmaf,
            true,
            true
        ));
        assert!(live_audio_mixing_enabled(
            CustomWriterOutput::Standard,
            true,
            true
        ));
        assert!(live_audio_mixing_enabled(
            CustomWriterOutput::Standard,
            true,
            false
        ));
        assert!(!live_audio_mixing_enabled(
            CustomWriterOutput::Standard,
            false,
            true
        ));
        assert!(segmented_output_enabled(CustomWriterOutput::ClipHls, false));
        assert!(live_audio_mixing_enabled(
            CustomWriterOutput::ClipHls,
            true,
            true
        ));
    }

    #[test]
    fn still_screen_cannot_fail_segmented_capture_startup() {
        // A still screen, or one that changed only before the boundary, has at
        // most one frame past it, so the writer never gets a closing frame.
        assert!(first_fragment_awaits_screen_changes(0, None));
        assert!(first_fragment_awaits_screen_changes(1, None));
        // Frames the writer dropped never close the fragment, but enough of
        // them means it's backed up, not that the screen is still.
        let stuck = FIRST_FRAGMENT_STUCK_OFFERED_FRAMES;
        assert!(first_fragment_awaits_screen_changes(stuck - 1, None));
        assert!(!first_fragment_awaits_screen_changes(stuck, None));
        // A moving screen fills two seconds past the boundary within the
        // wait, so a writer that produces nothing still fails startup.
        let moving_screen_frames = 2 * u64::from(NATIVE_CAPTURE_FPS);
        assert!(!first_fragment_awaits_screen_changes(
            moving_screen_frames,
            None
        ));
    }

    #[test]
    fn writer_that_stalls_after_its_closing_frame_fails_startup() {
        let just_closed = Some(Duration::ZERO);
        assert!(first_fragment_awaits_screen_changes(2, just_closed));
        let latency = FIRST_FRAGMENT_LATENCY;
        let in_window = Some(latency - Duration::from_millis(1));
        assert!(first_fragment_awaits_screen_changes(2, in_window));
        // Two early frames past the boundary and then a still screen: the
        // writer had what it needs, so no fragment means it's stuck.
        assert!(!first_fragment_awaits_screen_changes(2, Some(latency)));
        assert!(!first_fragment_awaits_screen_changes(
            2,
            Some(CAPTURE_FIRST_FRAGMENT_TIMEOUT)
        ));
    }

    #[test]
    fn writer_that_caught_up_keeps_its_latency_window() {
        // A writer that dropped frames while busy and then accepted its closing
        // ones still gets the full window, however many it was offered.
        let stuck = FIRST_FRAGMENT_STUCK_OFFERED_FRAMES;
        let latency = FIRST_FRAGMENT_LATENCY;
        let just_closed = Some(Duration::ZERO);
        assert!(first_fragment_awaits_screen_changes(stuck, just_closed));
        let in_window = Some(latency - Duration::from_millis(1));
        assert!(first_fragment_awaits_screen_changes(2 * stuck, in_window));
        assert!(!first_fragment_awaits_screen_changes(stuck, Some(latency)));
    }

    #[test]
    fn segment_progress_needs_initialization_and_a_media_fragment() {
        let initialization_only = SegmentProgress {
            bytes_written: 700,
            media_fragments: 0,
            has_initialization: true,
        };
        assert!(!initialization_only.has_media());
        assert!(SegmentProgress {
            bytes_written: 164_196,
            media_fragments: 1,
            has_initialization: true,
        }
        .has_media());
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn segment_output_failure_reaches_capture_startup() {
        let output = path("startup-segment-failure");
        let writer = CustomScreenCaptureWriter::new(
            &output,
            1280,
            800,
            false,
            false,
            false,
            false,
            CustomWriterOutput::RewindCmaf,
            false,
            None,
            NATIVE_CAPTURE_FPS,
        )
        .unwrap();
        let sink = writer.inner.lock().unwrap().segment_sink.clone().unwrap();
        sink.append(b"A", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(0.0));
        assert!(writer.failure().is_none());
        assert!(writer
            .segment_failure()
            .is_some_and(|error| error.contains("before initialization segment")));
        drop(writer);
        remove(&[&output]);
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn segment_output_failure_after_startup_reaches_the_watchdog() {
        let output = path("running-segment-failure");
        let writer = CustomScreenCaptureWriter::new(
            &output,
            1280,
            800,
            false,
            false,
            false,
            false,
            CustomWriterOutput::RewindCmaf,
            false,
            None,
            NATIVE_CAPTURE_FPS,
        )
        .unwrap();
        assert!(writer.output_failure_after_startup().is_none());
        let sink = writer.inner.lock().unwrap().segment_sink.clone().unwrap();
        sink.append(b"A", AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE, Some(0.0));
        assert!(writer
            .output_failure_after_startup()
            .is_some_and(|error| error.starts_with("segment output failed: ")));
        drop(writer);
        remove(&[&output]);
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn writer_that_stalls_after_a_still_screen_start_reaches_the_watchdog() {
        let output = path("running-first-fragment-overdue");
        let writer = CustomScreenCaptureWriter::new(
            &output,
            1280,
            800,
            false,
            false,
            false,
            false,
            CustomWriterOutput::RewindCmaf,
            false,
            None,
            NATIVE_CAPTURE_FPS,
        )
        .unwrap();
        let overdue_closing_frame = Instant::now()
            .checked_sub(FIRST_FRAGMENT_LATENCY + Duration::from_millis(1))
            .unwrap();
        {
            let mut state = writer.inner.lock().unwrap();
            state.video_frames_past_first_segment = 2;
            state.first_fragment_closing_frame_at = Some(overdue_closing_frame);
        }
        // Only a start accepted before its first fragment is held to the rule.
        assert!(writer.output_failure_after_startup().is_none());
        writer.await_first_fragment_after_startup();
        assert!(writer
            .output_failure_after_startup()
            .is_some_and(|error| error.starts_with("first media fragment overdue")));
        let sink = writer.inner.lock().unwrap().segment_sink.clone().unwrap();
        sink.append(b"init", AV_ASSET_WRITER_SEGMENT_TYPE_INITIALIZATION, None);
        sink.append(
            b"fragment",
            AV_ASSET_WRITER_SEGMENT_TYPE_SEPARABLE,
            Some(1.0),
        );
        assert!(writer.output_failure_after_startup().is_none());
        assert!(!writer.inner.lock().unwrap().awaiting_first_fragment);
        drop(writer);
        remove(&[&output]);
    }

    #[test]
    fn poisoned_segment_output_counts_as_failed() {
        let output = path("poisoned-segment-output");
        let sink = SegmentSink::create(&output).unwrap();
        assert!(sink.failure().is_none());
        let poisoner = Arc::clone(&sink);
        let _ = std::thread::spawn(move || {
            let _state = poisoner.state.lock().unwrap();
            panic!("poison the segment output lock");
        })
        .join();
        assert!(sink.failure().is_some());
        drop(sink);
        remove(&[&output]);
    }

    #[test]
    fn mic_denoiser_preserves_frame_boundaries_and_duration() {
        let mut denoiser = MicDenoiser::new();
        let first = vec![0.08_f32; 300 * 2];
        let second = vec![0.12_f32; 300 * 2];

        assert!(denoiser.process(&first, 10.0).is_empty());
        let processed = denoiser.process(&second, 10.0 + 300.0 / 48_000.0);
        assert_eq!(processed.len(), 1);
        assert_eq!(processed[0].0.len(), 480 * 2);
        assert_eq!(processed[0].1, 10.0);
        assert!(processed[0].0.iter().all(|sample| sample.is_finite()));
        assert!(processed[0].0.iter().any(|sample| sample.abs() > 0.01));

        let flushed = denoiser.flush();
        assert_eq!(flushed.len(), 1);
        assert_eq!(flushed[0].0.len(), 120 * 2);
        assert!(flushed[0].0.iter().all(|sample| sample.is_finite()));
    }

    #[test]
    fn mic_denoiser_resets_pending_audio_after_pause() {
        let mut denoiser = MicDenoiser::new();
        let input = vec![0.1_f32; 120 * 2];
        assert!(denoiser.process(&input, 10.0).is_empty());
        denoiser.reset();
        assert!(denoiser.flush().is_empty());
        assert!(denoiser.process(&input, 20.0).is_empty());
        assert_eq!(denoiser.flush()[0].1, 20.0);
    }

    #[test]
    fn mic_only_mixer_does_not_wait_for_a_disabled_system_source() {
        let mixer = LiveAudioMixer::new(false, true, false, true).unwrap();
        assert_eq!(mixer.compute_safe_end(false), 0);
    }

    #[test]
    fn replacement_stream_rejects_callbacks_from_the_prior_generation() {
        assert!(stream_generation_is_current(1, 1));
        assert!(!stream_generation_is_current(1, 0));
    }

    #[test]
    fn timestamp_admission_rejects_equal_and_regressing_samples() {
        assert!(sample_pts_advances(None, 1.0));
        assert!(sample_pts_advances(Some(1.0), 1.01));
        assert!(!sample_pts_advances(Some(1.0), 1.0));
        assert!(!sample_pts_advances(Some(1.0), 0.99));
    }

    #[test]
    fn clip_sink_gate_orders_prepare_activate_and_logical_close() {
        let gate = ClipSinkGate::new();
        assert!(!gate.accepts(), "prepared sinks ignore callbacks");
        gate.state
            .store(ClipSinkState::Active as u64, Ordering::SeqCst);
        assert!(gate.accepts(), "activated sink accepts callbacks");
        gate.state
            .store(ClipSinkState::Closed as u64, Ordering::SeqCst);
        assert!(!gate.accepts(), "logical close wins before finalization");
    }

    #[test]
    fn clip_sink_slot_rejects_second_install() {
        let mut slot = None;
        install_only_slot(&mut slot, 1_u8).unwrap();
        assert!(install_only_slot(&mut slot, 2_u8).is_err());
        assert_eq!(slot, Some(1));
    }

    #[test]
    fn audio_sidecars_preserve_sources_and_rotate_as_valid_float_wav() {
        let first = path("audio-first");
        let second = path("audio-second");
        let sidecars = AudioSidecarManager::create(
            &first,
            crate::capture_audio_bus::AudioSources::new(true, true),
        )
        .unwrap();
        sidecars.append(false, &[0.25; 480], 48_000.0, 10.010, 10.0);
        sidecars.append(true, &[0.5; 480], 48_000.0, 10.020, 10.0);
        sidecars.begin_fence().unwrap();
        sidecars.append(false, &[0.1; 960], 48_000.0, 10.025, 10.0);
        sidecars.append(true, &[0.2; 960], 48_000.0, 10.025, 10.0);
        sidecars.complete_fence(&second, 0.030).unwrap();
        sidecars.append(false, &[0.1; 480], 48_000.0, 10.040, 10.0);
        sidecars.append(true, &[0.2; 480], 48_000.0, 10.040, 10.0);
        sidecars.finish().unwrap();

        let first_system = audio_sidecar_path(&first, "system");
        let first_microphone = audio_sidecar_path(&first, "microphone");
        let second_system = audio_sidecar_path(&second, "system");
        let second_microphone = audio_sidecar_path(&second, "microphone");
        for wav in [
            &first_system,
            &first_microphone,
            &second_system,
            &second_microphone,
        ] {
            let bytes = std::fs::read(wav).unwrap();
            assert_eq!(&bytes[..4], b"RIFF");
            assert_eq!(&bytes[8..12], b"WAVE");
            assert!(bytes.len() > 44);
        }
        let wav_samples = |path: &Path| (std::fs::metadata(path).unwrap().len() - 44) / 4;
        assert_eq!(wav_samples(&first_system), 1_440);
        assert_eq!(wav_samples(&first_microphone), 1_440);
        assert_eq!(wav_samples(&second_system), 960);
        assert_eq!(wav_samples(&second_microphone), 960);
        remove(&[
            &first_system,
            &first_microphone,
            &second_system,
            &second_microphone,
        ]);
    }
}

#[cfg(test)]
mod mic_meter_tests {
    use super::*;

    /// The bar's "audible" line (`MIC_AUDIBLE_LEVEL` in shared/audio-meter.ts).
    const AUDIBLE: f32 = 0.012;
    const BUFFER_SECONDS: f64 = 1024.0 / 48_000.0;

    fn soft_speech() -> Vec<f32> {
        // A soft mic: rms around 0.004, peaks near 0.01, below the bar's
        // audible line before any gain.
        (0..480)
            .map(|i| if i % 2 == 0 { 0.004 } else { -0.004 })
            .chain([0.01])
            .collect()
    }

    /// Steady hiss at rms ~0.009, as from a noisy preamp: the recording's
    /// denoiser removes it.
    fn background_noise(buffers: usize) -> Vec<Vec<f32>> {
        let mut seed: u32 = 0x1234_5678;
        (0..buffers)
            .map(|_| {
                (0..1024)
                    .map(|_| {
                        seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                        ((seed >> 8) as f32 / (1u32 << 24) as f32 - 0.5) * 0.03
                    })
                    .collect()
            })
            .collect()
    }

    fn writer(writer_id: u64, pause_offset_seconds: f64) -> MicMeterSource {
        MicMeterSource {
            writer_id,
            pause_offset_seconds,
            mixes_system_audio: false,
            mixer_anchor_seconds: None,
            mixer_out_pos: 0,
            mixer_limiter_gain: 1.0,
        }
    }

    /// Feeds contiguous buffers from `start_pts`; returns each level.
    fn feed(
        meter: &mut MicMeter,
        buffers: &[Vec<f32>],
        start_pts: f64,
        sources: &[MicMeterSource],
    ) -> Vec<f32> {
        buffers
            .iter()
            .enumerate()
            .map(|(i, buffer)| meter.level(buffer, start_pts + i as f64 * BUFFER_SECONDS, sources))
            .collect()
    }

    /// A meter whose writer 1 has learned the hiss of `noise` (from pts 0).
    fn settled_meter(noise: &[Vec<f32>]) -> MicMeter {
        let mut meter = MicMeter::new();
        let levels = feed(&mut meter, noise, 0.0, &[writer(1, 0.0)]);
        assert!(levels[399] < AUDIBLE, "settled level {}", levels[399]);
        meter
    }

    const AFTER_NOISE: f64 = 400.0 * BUFFER_SECONDS;

    #[test]
    fn a_quiet_voice_is_boosted_like_the_recording() {
        let mut meter = WriterMicMeter::new();
        let speech = soft_speech();
        let mut level = 0.0;
        // About 3 s: past MicAutoGain's warmup and boost time constants.
        for _ in 0..300 {
            level = meter.boosted_level(&speech);
        }
        assert!(level >= 0.05, "level {level}");
        assert!(meter.auto_gain.gain <= MIC_AGC_MAX_GAIN);
    }

    #[test]
    fn a_loud_voice_is_not_boosted() {
        let mut meter = WriterMicMeter::new();
        let loud: Vec<f32> = (0..480)
            .map(|i| if i % 2 == 0 { 0.3 } else { -0.3 })
            .collect();
        // The envelope starts at zero, so the first buffers get a small lift
        // (as in the recording); once it settles the gain returns to unity.
        let levels: Vec<f32> = (0..300).map(|_| meter.boosted_level(&loud)).collect();
        assert!(levels.iter().all(|&level| level <= 0.33), "{levels:?}");
        assert!((levels[299] - 0.3).abs() < 0.001, "settled {}", levels[299]);
    }

    #[test]
    fn digital_silence_stays_silent() {
        let mut meter = MicMeter::new();
        let silence = vec![0.0_f32; 1024];
        for i in 0..60 {
            let pts = i as f64 * BUFFER_SECONDS;
            assert_eq!(meter.level(&silence, pts, &[writer(1, 0.0)]), 0.0);
            assert_eq!(meter.level(&silence, pts, &[]), 0.0);
        }
    }

    #[test]
    fn without_recording_gain_the_meter_shows_the_raw_peak() {
        let mut meter = MicMeter::new();
        for i in 0..60 {
            assert_eq!(meter.level(&soft_speech(), i as f64, &[]), 0.01);
        }
    }

    #[test]
    fn noise_the_recording_denoises_away_does_not_hide_the_warning() {
        let noise = background_noise(400);
        // Gain estimated from the raw signal would lift the hiss over the line.
        let mut raw = WriterMicMeter::new();
        let raw_level = noise
            .iter()
            .map(|buffer| raw.boosted_level(buffer))
            .last()
            .unwrap();
        assert!(raw_level >= AUDIBLE, "raw level {raw_level}");
        // Through the recording's denoiser it stays below the line once the
        // denoiser has learned the noise (~6 s in, before 400 buffers end).
        let mut meter = MicMeter::new();
        let levels = feed(&mut meter, &noise, 0.0, &[writer(1, 0.0)]);
        let settled = levels[300..].iter().copied().fold(0.0_f32, f32::max);
        assert!(settled < AUDIBLE, "denoised level {settled}");
    }

    #[test]
    fn the_meter_denoiser_restarts_on_a_pause_like_the_mixer() {
        let noise = background_noise(400);
        let mut meter = settled_meter(&noise);
        // No pause: the learned state carries on.
        assert!(meter.level(&noise[0], AFTER_NOISE, &[writer(1, 0.0)]) < AUDIBLE);
        // Resumed after a 2 s pause: the mixer's denoiser starts over, and so
        // does the meter's, which no longer hides the hiss.
        let resumed = meter.level(&noise[1], AFTER_NOISE + 2.0, &[writer(1, 2.0)]);
        assert!(resumed >= AUDIBLE, "resumed level {resumed}");
    }

    #[test]
    fn the_meter_denoiser_restarts_on_a_mic_timestamp_gap() {
        let noise = background_noise(400);
        let mut meter = settled_meter(&noise);
        // Contiguous timestamps: the state carries on.
        assert!(meter.level(&noise[0], AFTER_NOISE, &[writer(1, 0.0)]) < AUDIBLE);
        // Buffers dropped (a gap over MicDenoiser's 20 ms): it starts over.
        let after_gap = meter.level(
            &noise[1],
            AFTER_NOISE + BUFFER_SECONDS + 0.5,
            &[writer(1, 0.0)],
        );
        assert!(after_gap >= AUDIBLE, "level after gap {after_gap}");
    }

    /// Pushes `chunks` (start pts, samples) through the meter's timeline and
    /// a real `MixerTimeline` + `MixGainStage` anchored at `anchor` (the first
    /// source's pts) with the output floored at `session_floor` (as
    /// `set_min_start` does), with system audio optionally keeping the output
    /// running, and checks every boosted mic peak and the final gain match.
    fn assert_gain_matches_mixer(
        chunks: &[(f64, Vec<f32>)],
        mixes_system_audio: bool,
        anchor: f64,
        session_floor: i64,
    ) {
        let rate = AUDIO_OUTPUT_SAMPLE_RATE as i64;
        let mut meter = WriterMicMeter::new();
        let mut timeline = MixerTimeline::new();
        let mut recording = MixGainStage::new(rate as i32, true);
        let mut out_pos = session_floor;
        // As `LiveAudioMixer::drain_consumed`.
        let drain = |timeline: &mut MixerTimeline, out_pos: i64| {
            let consumed =
                (((out_pos - timeline.base_frame).max(0) * 2) as usize).min(timeline.samples.len());
            timeline.samples.drain(..consumed);
            timeline.base_frame = timeline.base_frame.max(out_pos);
        };
        for (pts, samples) in chunks {
            let frame_index = (((pts - anchor) * rate as f64).round() as i64).max(0);
            if mixes_system_audio {
                // System audio keeps the mixer emitting through the mic gap.
                while out_pos < frame_index {
                    recording.frame((0.0, 0.0), timeline.sample_at(out_pos));
                    out_pos += 1;
                }
                drain(&mut timeline, out_pos);
            }
            let source = MicMeterSource {
                writer_id: 1,
                pause_offset_seconds: 0.0,
                mixes_system_audio,
                mixer_anchor_seconds: Some(anchor),
                mixer_out_pos: out_pos,
                mixer_limiter_gain: 1.0,
            };
            let meter_peak = meter.push_timeline(samples, *pts, &source);
            let stereo: Vec<f32> = samples.iter().flat_map(|&s| [s, s]).collect();
            timeline.push_at(frame_index, &stereo, out_pos, rate * 2);
            let mut saved_peak = 0.0_f32;
            while out_pos < timeline.end_frame() {
                let mic = timeline.sample_at(out_pos);
                let (left, _) = recording.frame((0.0, 0.0), mic);
                if mic != (0.0, 0.0) {
                    saved_peak = saved_peak.max(left.abs());
                }
                out_pos += 1;
            }
            drain(&mut timeline, out_pos);
            assert_eq!(meter_peak, saved_peak, "chunk at {pts}");
        }
        assert_eq!(meter.auto_gain.gain, recording.mic.gain);
        assert_eq!(meter.auto_gain.mean_square, recording.mic.mean_square);
    }

    fn speech_chunks(starts: impl Iterator<Item = f64>) -> Vec<(f64, Vec<f32>)> {
        let speech: Vec<f32> = soft_speech().iter().copied().cycle().take(4_800).collect();
        starts.map(|start| (start, speech.clone())).collect()
    }

    #[test]
    fn meter_gain_advances_through_a_mic_gap_like_the_mixer() {
        // The mic drops out for 0.7 s (5 s with system audio) and recovers.
        for (gap, system) in [(0.7, false), (5.0, true)] {
            let chunks = speech_chunks(
                (0..20)
                    .map(|i| i as f64 * 0.1)
                    .chain((0..20).map(|i| 2.0 + gap + i as f64 * 0.1)),
            );
            assert_gain_matches_mixer(&chunks, system, 0.0, 0);
        }
    }

    #[test]
    fn meter_anchors_like_the_mixer_on_a_system_first_start() {
        // System audio arrived first at 10.0 s and anchored the mixer; the
        // session starts at 10.2 s (output floored there); the mic starts at
        // 10.1 s, so its first 0.1 s is pre-start audio the mixer drops.
        let chunks = speech_chunks((0..30).map(|i| 10.1 + i as f64 * 0.1));
        assert_gain_matches_mixer(&chunks, true, 10.0, 9_600);
        assert_gain_matches_mixer(&chunks, false, 10.0, 9_600);
        // A mic-first start anchors on the mic, as before.
        assert_gain_matches_mixer(&chunks, false, 10.1, 0);
    }

    #[test]
    fn meter_gain_follows_the_recordings_gain_stage_sample_for_sample() {
        // Silence, then a quiet voice starting: the onset where a faster meter
        // gain would hide the warning while the saved audio is still quiet.
        let mut signal = vec![0.0_f32; 48_000];
        signal.extend(soft_speech().iter().copied().cycle().take(3 * 48_000));
        let mut meter = WriterMicMeter::new();
        let mut recording = MixGainStage::new(AUDIO_OUTPUT_SAMPLE_RATE as i32, true);
        for buffer in signal.chunks(1024) {
            let saved_peak = buffer
                .iter()
                .map(|&sample| recording.frame((0.0, 0.0), (sample, sample)).0.abs())
                .fold(0.0_f32, f32::max);
            assert_eq!(meter.boosted_level(buffer), saved_peak);
        }
        assert_eq!(meter.auto_gain.gain, recording.mic.gain);
    }

    #[test]
    fn each_writer_keeps_its_own_meter_state() {
        let noise = background_noise(400);
        let mut meter = settled_meter(&noise);
        let learned_gain = meter.writers[&1].auto_gain.gain;
        // A Clip sink takes over: its own fresh state, which shows the hiss.
        let switched = meter.level(&noise[0], AFTER_NOISE, &[writer(2, 0.0)]);
        assert!(switched >= AUDIBLE, "level after switch {switched}");
        assert!(!meter.writers[&2].auto_gain.levelled);
        // The main writer's state is untouched while the sink is shown...
        assert_eq!(meter.writers[&1].auto_gain.gain, learned_gain);
        // ...and carries on, still levelled, when the main writer is back.
        meter.level(&noise[1], AFTER_NOISE + BUFFER_SECONDS, &[writer(1, 0.0)]);
        assert!(meter.writers[&1].auto_gain.levelled);
        assert!(meter.writers[&1].auto_gain.gain > MIC_AGC_MIN_GAIN);
    }

    #[test]
    fn a_paused_clip_sink_keeps_its_meter_state() {
        let noise = background_noise(400);
        let mut meter = settled_meter(&noise);
        let learned_gain = meter.writers[&1].auto_gain.gain;
        // The sink pauses: nothing boosts the saved mic, the bar shows raw,
        // and the sink's meter state is kept as the sink keeps its gain stage.
        for i in 0..50 {
            let pts = AFTER_NOISE + i as f64 * BUFFER_SECONDS;
            assert_eq!(meter.level(&soft_speech(), pts, &[]), 0.01);
        }
        assert_eq!(meter.writers[&1].auto_gain.gain, learned_gain);
        // It resumes: its gain stage continues instead of starting at unity.
        meter.level(
            &noise[0],
            AFTER_NOISE + 50.0 * BUFFER_SECONDS,
            &[writer(1, 1.0)],
        );
        assert!(meter.writers[&1].auto_gain.levelled);
        assert!(meter.writers[&1].auto_gain.gain > MIC_AGC_MIN_GAIN);
    }

    #[test]
    fn every_saving_writer_is_tracked_and_the_first_is_shown() {
        let noise = background_noise(400);
        let mut meter = settled_meter(&noise);
        let both = [writer(1, 0.0), writer(2, 0.0)];
        let shown = meter.level(&noise[0], AFTER_NOISE, &both);
        assert!(shown < AUDIBLE, "shown level {shown}");
        assert!(meter.writers.contains_key(&2));
        // Old writers are forgotten beyond the cap, the current ones are kept.
        for id in 3..10 {
            meter.level(&noise[1], AFTER_NOISE, &[writer(id, 0.0), writer(1, 0.0)]);
        }
        assert!(meter.writers.len() <= MIC_METER_MAX_WRITERS);
        assert!(meter.writers.contains_key(&1) && meter.writers.contains_key(&9));
    }

    /// CPU cost of the meter on the capture thread, as a share of real time
    /// for one core. Run in release:
    /// `cargo test --release --lib mic_meter_cpu_cost -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn mic_meter_cpu_cost() {
        const SECONDS: usize = 120;
        // 10 ms buffers of speech-level noise, as ScreenCaptureKit delivers.
        let mut seed: u32 = 7;
        let buffers: Vec<Vec<f32>> = (0..SECONDS * 100)
            .map(|_| {
                (0..480)
                    .map(|_| {
                        seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                        ((seed >> 8) as f32 / (1u32 << 24) as f32 - 0.5) * 0.2
                    })
                    .collect()
            })
            .collect();
        for writers in [1_u64, 2] {
            let sources: Vec<MicMeterSource> = (1..=writers).map(|id| writer(id, 0.0)).collect();
            let mut meter = MicMeter::new();
            let started = Instant::now();
            for (i, buffer) in buffers.iter().enumerate() {
                std::hint::black_box(meter.level(buffer, i as f64 * 0.01, &sources));
            }
            let elapsed = started.elapsed().as_secs_f64();
            eprintln!(
                "mic meter, {writers} writer(s): {:.1} us per 10 ms buffer, {:.3}% of one core",
                elapsed / buffers.len() as f64 * 1e6,
                elapsed / SECONDS as f64 * 100.0
            );
        }
    }

    #[test]
    fn the_meter_snapshot_includes_the_session_start_floor() {
        // The first mic buffer (100 ms from 10.0 s) straddles the session
        // start at 10.05 s: the mixer anchors on it and floors its output at
        // 50 ms, so the first half is never saved.
        let mut mixer = LiveAudioMixer::new(false, true, false, true).unwrap();
        let speech: Vec<f32> = soft_speech().iter().copied().cycle().take(4_800).collect();
        let stereo: Vec<f32> = speech.iter().flat_map(|&s| [s, s]).collect();
        let snapshot = mixer
            .push_and_floor(MixSource::Mic, &stereo, 10.0, Some(10.05))
            .unwrap();
        // As `set_min_start` computes it (2401: 0.05 s is not exact in f64).
        let floor = ((10.05 - 10.0) * 48_000.0_f64).ceil() as i64;
        assert!((2_400..=2_401).contains(&floor));
        assert_eq!(snapshot.anchor_seconds, Some(10.0));
        assert_eq!(snapshot.out_pos, floor);
        // System audio is not snapshotted for the meter.
        assert_eq!(
            mixer.push_and_floor(MixSource::System, &stereo, 10.0, Some(10.05)),
            None
        );
        // With that snapshot the meter drops the same pre-session samples as
        // a real MixerTimeline + MixGainStage floored at 50 ms.
        assert_gain_matches_mixer(&[(10.0, speech)], false, 10.0, snapshot.out_pos);
    }

    #[test]
    fn the_meter_applies_the_mixers_shared_peak_limiter() {
        // Loud system audio drives the mixer's shared limiter below unity.
        let mut mixer = LiveAudioMixer::new(false, true, true, true).unwrap();
        for _ in 0..4_800 {
            mixer.gain.frame((0.99, 0.99), (0.0, 0.0));
        }
        let limiter_gain = mixer.gain.limiter.gain;
        assert!(limiter_gain < 0.95, "limiter gain {limiter_gain}");
        // The mic snapshot carries that gain from the mixer's own state.
        let stereo = vec![0.0_f32; 960];
        let snapshot = mixer
            .push_and_floor(MixSource::Mic, &stereo, 1.0, None)
            .unwrap();
        assert_eq!(snapshot.limiter_gain, limiter_gain);
        // The meter scales the boosted mic by it, as the saved mix does.
        let noise = background_noise(2);
        let source = |gain| MicMeterSource {
            mixer_limiter_gain: gain,
            ..writer(1, 0.0)
        };
        let unlimited = WriterMicMeter::new().level(&noise[0], 0.0, &source(1.0));
        let limited = WriterMicMeter::new().level(&noise[0], 0.0, &source(limiter_gain));
        assert!(unlimited > 0.0);
        assert_eq!(limited, unlimited * limiter_gain);
    }

    #[test]
    fn a_writer_is_metered_only_with_the_timeline_from_this_mic_push() {
        let snapshot = MixerMicSnapshot {
            pts_seconds: 12.5,
            pause_offset_seconds: 1.0,
            anchor_seconds: Some(10.0),
            out_pos: 4_800,
            limiter_gain: 0.7,
        };
        // The writer pushed this buffer: its timeline, taken with the push.
        assert_eq!(
            MicMeterSource::from_snapshot(7, true, Some(snapshot), 12.5),
            Some(MicMeterSource {
                writer_id: 7,
                pause_offset_seconds: 1.0,
                mixes_system_audio: true,
                mixer_anchor_seconds: Some(10.0),
                mixer_out_pos: 4_800,
                mixer_limiter_gain: 0.7,
            })
        );
        // It skipped this buffer (not recording, sink paused): an older
        // snapshot or none, so the writer is not metered for it.
        assert_eq!(
            MicMeterSource::from_snapshot(7, true, Some(snapshot), 12.51),
            None
        );
        assert_eq!(MicMeterSource::from_snapshot(7, true, None, 12.5), None);
    }

    fn job(samples: Vec<f32>, pts_seconds: f64, queued_at: Instant) -> MicMeterJob {
        MicMeterJob {
            samples,
            pts_seconds,
            sources: vec![writer(1, 0.0)],
            queued_at,
        }
    }

    #[test]
    fn the_meter_queue_is_bounded_and_the_worker_starts_over_after_drops() {
        let (sender, jobs) = std::sync::mpsc::sync_channel(MIC_METER_QUEUE_BUFFERS);
        let queue = MicMeterQueue::new(Some(sender));
        let now = Instant::now();
        for i in 0..MIC_METER_QUEUE_BUFFERS + 5 {
            assert_eq!(queue.send(job(soft_speech(), i as f64 * 0.01, now)), None);
        }
        assert_eq!(jobs.try_iter().count(), MIC_METER_QUEUE_BUFFERS);
        assert_eq!(queue.dropped.load(Ordering::Relaxed), 5);
        // The worker drops its mirrored state on the next buffer it handles.
        let mut worker = MicMeterWorker::new(Arc::clone(&queue.dropped));
        let noise = background_noise(400);
        for (i, buffer) in noise.iter().enumerate() {
            worker.handle(&job(buffer.clone(), i as f64 * BUFFER_SECONDS, now), now);
        }
        assert!(worker.meter.writers[&1].auto_gain.levelled);
        queue.dropped.fetch_add(1, Ordering::Relaxed);
        worker.handle(&job(noise[0].clone(), AFTER_NOISE, now), now);
        assert!(!worker.meter.writers[&1].auto_gain.levelled);
        assert_eq!(queue.dropped.load(Ordering::Relaxed), 0);
    }

    #[test]
    fn the_worker_sends_every_third_fresh_level_only() {
        let mut worker = MicMeterWorker::new(Arc::new(AtomicU64::new(0)));
        let queued = Instant::now();
        let fresh = queued + MIC_METER_MAX_LEVEL_AGE;
        let stale = queued + MIC_METER_MAX_LEVEL_AGE + Duration::from_millis(1);
        let speech = soft_speech();
        let sent: Vec<bool> = (0..6)
            .map(|i| {
                worker
                    .handle(&job(speech.clone(), i as f64 * 0.01, queued), fresh)
                    .is_some()
            })
            .collect();
        assert_eq!(sent, [true, false, false, true, false, false]);
        // A late level is not sent, but the buffer still advances the state.
        let before = worker.meter.writers[&1].auto_gain.mean_square;
        let late: Vec<f32> = speech.iter().copied().cycle().take(1024).collect();
        assert_eq!(worker.handle(&job(late, 0.06, queued), stale), None);
        assert_ne!(worker.meter.writers[&1].auto_gain.mean_square, before);
    }

    #[test]
    fn without_the_worker_the_capture_side_sends_the_raw_level() {
        // The worker failed to start.
        let queue = MicMeterQueue::new(None);
        let now = Instant::now();
        let levels: Vec<Option<f32>> = (0..4)
            .map(|i| queue.send(job(soft_speech(), i as f64 * 0.01, now)))
            .collect();
        assert_eq!(levels, [Some(0.01), None, None, Some(0.01)]);
        assert!(queue.unavailable_logged.load(Ordering::Relaxed));
        // The worker stopped: sends fail, and the same fallback applies.
        let (sender, jobs) = std::sync::mpsc::sync_channel(MIC_METER_QUEUE_BUFFERS);
        drop(jobs);
        let queue = MicMeterQueue::new(Some(sender));
        assert_eq!(queue.send(job(soft_speech(), 0.0, now)), Some(0.01));
    }
}

#[cfg(test)]
mod capture_cadence_tests {
    use super::*;

    const PASSIVE: u32 = 5;

    #[test]
    fn capture_profiles_keep_writer_settings_coherent() {
        let ordinary = NativeCaptureProfile::rewind(false).fps();
        let passive = NativeCaptureProfile::rewind(true).fps();
        assert_eq!(capture_video_bit_rate(1280, 720, ordinary), 3_317_760);
        assert_eq!(capture_keyframe_interval(ordinary), 18);
        assert_eq!(capture_video_bit_rate(1280, 720, passive), 691_200);
        assert_eq!(capture_keyframe_interval(passive), 3);
        // Every profile keeps a keyframe inside each one-second fragment.
        for frame_rate in [passive, ordinary, NATIVE_MOTION_CAPTURE_FPS] {
            let seconds = capture_keyframe_interval(frame_rate) as f64 / f64::from(frame_rate);
            assert!(seconds < 1.0, "{frame_rate} fps keyframes every {seconds}s");
        }
    }

    #[test]
    fn cadence_demand_transitions_only_on_first_acquire_and_final_release() {
        let mut demand = CadenceDemandState::default();
        assert_eq!(demand.target_frame_rate(PASSIVE), PASSIVE);
        assert!(demand.acquire("clip-a", NATIVE_CAPTURE_FPS));
        assert_eq!(demand.target_frame_rate(PASSIVE), NATIVE_CAPTURE_FPS);
        assert!(!demand.acquire("clip-a", NATIVE_CAPTURE_FPS));
        assert!(demand.acquire("clip-b", NATIVE_CAPTURE_FPS));
        assert!(demand.release("clip-a"));
        assert_eq!(demand.target_frame_rate(PASSIVE), NATIVE_CAPTURE_FPS);
        assert!(!demand.release("clip-a"));
        assert_eq!(demand.target_frame_rate(PASSIVE), NATIVE_CAPTURE_FPS);
        assert!(demand.release("clip-b"));
        assert_eq!(demand.target_frame_rate(PASSIVE), PASSIVE);
    }

    #[test]
    fn failed_first_acquire_can_roll_back_without_stranding_demand() {
        let mut demand = CadenceDemandState::default();
        assert!(demand.acquire("clip-a", NATIVE_CAPTURE_FPS));
        demand.rollback_acquire("clip-a");
        assert_eq!(demand.target_frame_rate(PASSIVE), PASSIVE);
        assert!(!demand.release("clip-a"));
        assert!(demand.acquire("clip-b", NATIVE_CAPTURE_FPS));
        assert_eq!(demand.target_frame_rate(PASSIVE), NATIVE_CAPTURE_FPS);
    }

    #[test]
    fn flag_off_demand_never_moves_the_producer_off_its_ordinary_rate() {
        let base = NativeCaptureProfile::rewind(false).fps();
        let mut demand = CadenceDemandState::default();
        assert!(demand.acquire("clip", NATIVE_CAPTURE_FPS));
        assert_eq!(demand.target_frame_rate(base), base);
        assert!(demand.release("clip"));
        assert_eq!(demand.target_frame_rate(base), base);
    }

    #[test]
    fn motion_clip_demand_runs_at_sixty_then_returns_to_passive_five() {
        let base = NativeCaptureProfile::rewind(true).fps();
        assert_eq!(base, PASSIVE);
        let mut demand = CadenceDemandState::default();
        assert!(demand.acquire("motion-clip", NATIVE_MOTION_CAPTURE_FPS));
        assert_eq!(demand.target_frame_rate(base), NATIVE_MOTION_CAPTURE_FPS);
        // The live stream asks ScreenCaptureKit for the motion stream rate,
        // exactly as a motion take that starts its own producer does.
        assert_eq!(
            native_stream_frame_rate(demand.target_frame_rate(base)),
            native_stream_frame_rate(NATIVE_MOTION_CAPTURE_FPS)
        );
        assert!(demand.release("motion-clip"));
        assert_eq!(demand.target_frame_rate(base), PASSIVE);
        assert_eq!(native_stream_frame_rate(PASSIVE), PASSIVE);
    }

    #[test]
    fn nested_normal_and_motion_demands_keep_the_fastest_until_each_releases() {
        let base = NativeCaptureProfile::rewind(true).fps();
        let mut demand = CadenceDemandState::default();
        assert!(demand.acquire("normal-clip", NATIVE_CAPTURE_FPS));
        assert!(demand.acquire("motion-clip", NATIVE_MOTION_CAPTURE_FPS));
        assert_eq!(demand.target_frame_rate(base), NATIVE_MOTION_CAPTURE_FPS);
        assert!(demand.release("motion-clip"));
        assert_eq!(demand.target_frame_rate(base), NATIVE_CAPTURE_FPS);
        assert!(demand.release("normal-clip"));
        assert_eq!(demand.target_frame_rate(base), PASSIVE);
    }

    #[test]
    fn flag_off_motion_demand_returns_to_the_ordinary_rate() {
        let base = NativeCaptureProfile::rewind(false).fps();
        let mut demand = CadenceDemandState::default();
        assert!(demand.acquire("motion-clip", NATIVE_MOTION_CAPTURE_FPS));
        assert_eq!(demand.target_frame_rate(base), NATIVE_MOTION_CAPTURE_FPS);
        assert!(demand.release("motion-clip"));
        assert_eq!(demand.target_frame_rate(base), NATIVE_CAPTURE_FPS);
    }

    fn restart_params(rate: &Arc<CaptureFrameRate>) -> RestartParams {
        RestartParams {
            recording_id: None,
            include_audio: false,
            capture_system_audio: false,
            include_camera_overlay: false,
            emit_recorder_stop: false,
            mic_device_id: None,
            mic_device_label: None,
            target_display_id: None,
            require_target_display: false,
            target_window_id: None,
            target_window_dimensions: None,
            alignment_generation: 0,
            capture_region: None,
            width: 1280,
            height: 720,
            frame_rate: Arc::clone(rate),
        }
    }

    #[test]
    fn restart_params_share_the_live_cadence_with_pause_and_watchdog_copies() {
        let rate = Arc::new(CaptureFrameRate::new(PASSIVE));
        let params = restart_params(&rate);
        let resume_copy = params.clone();
        let watchdog_copy = params.clone();
        rate.set_target(NATIVE_CAPTURE_FPS);
        assert_eq!(resume_copy.frame_rate(), NATIVE_CAPTURE_FPS);
        assert_eq!(watchdog_copy.frame_rate(), NATIVE_CAPTURE_FPS);
        rate.set_target(PASSIVE);
        assert_eq!(params.frame_rate(), PASSIVE);
        assert_eq!(watchdog_copy.frame_rate(), PASSIVE);
    }

    #[test]
    fn successful_cadence_updates_record_the_applied_rate_and_skip_repeats() {
        let rate = CaptureFrameRate::new(PASSIVE);
        assert_eq!(
            apply_cadence_target(&rate, NATIVE_CAPTURE_FPS, false, || Ok(())),
            Ok(CadenceApply::Updated)
        );
        assert_eq!(rate.target(), NATIVE_CAPTURE_FPS);
        assert_eq!(rate.applied(), Some(NATIVE_CAPTURE_FPS));
        assert_eq!(
            apply_cadence_target(&rate, NATIVE_CAPTURE_FPS, false, || {
                panic!("an applied rate needs no update")
            }),
            Ok(CadenceApply::Unchanged)
        );
    }

    #[test]
    fn a_failed_downshift_rebuilds_at_the_target_and_never_skips_the_next_update() {
        let rate = Arc::new(CaptureFrameRate::new(PASSIVE));
        let watchdog_params = restart_params(&rate);
        assert_eq!(
            apply_cadence_target(&rate, NATIVE_CAPTURE_FPS, false, || Ok(())),
            Ok(CadenceApply::Updated)
        );

        // The Clip releases; the downshift to the passive rate fails.
        assert!(
            apply_cadence_target(&rate, PASSIVE, false, || Err("update failed".into())).is_err()
        );
        assert_eq!(rate.applied(), None);
        // A watchdog rebuild or resume builds at the target, not at the rate
        // the failed update left behind.
        assert_eq!(watchdog_params.frame_rate(), PASSIVE);

        // With the applied rate unknown, neither the passive rate nor the
        // Clip rate is skipped as already applied.
        let mut updates = 0;
        assert_eq!(
            apply_cadence_target(&rate, NATIVE_CAPTURE_FPS, false, || {
                updates += 1;
                Err("update failed again".into())
            }),
            Err("update failed again".to_string())
        );
        assert_eq!(
            apply_cadence_target(&rate, PASSIVE, false, || {
                updates += 1;
                Ok(())
            }),
            Ok(CadenceApply::Updated)
        );
        assert_eq!(updates, 2);
        assert_eq!(rate.applied(), Some(PASSIVE));
    }

    #[test]
    fn a_rebuild_records_the_rate_it_built_at_as_applied() {
        let rate = Arc::new(CaptureFrameRate::new(PASSIVE));
        let params = restart_params(&rate);
        rate.set_target(NATIVE_CAPTURE_FPS);
        rate.mark_unknown();
        let built_frame_rate = params.frame_rate();
        params.frame_rate.mark_applied(built_frame_rate);
        assert_eq!(rate.applied(), Some(NATIVE_CAPTURE_FPS));
        assert_eq!(
            apply_cadence_target(&rate, NATIVE_CAPTURE_FPS, false, || {
                panic!("the rebuilt stream already runs at the target")
            }),
            Ok(CadenceApply::Unchanged)
        );
    }

    #[test]
    fn a_paused_producer_records_the_target_for_resume_without_updating() {
        let rate = Arc::new(CaptureFrameRate::new(PASSIVE));
        let params = restart_params(&rate);
        assert_eq!(
            apply_cadence_target(&rate, NATIVE_CAPTURE_FPS, true, || {
                panic!("a paused producer has no live stream to update")
            }),
            Ok(CadenceApply::DeferredWhilePaused)
        );
        assert_eq!(params.frame_rate(), NATIVE_CAPTURE_FPS);
        assert_eq!(rate.applied(), Some(PASSIVE));
        assert_eq!(
            apply_cadence_target(&rate, PASSIVE, true, || {
                panic!("a paused producer has no live stream to update")
            }),
            Ok(CadenceApply::Unchanged)
        );
        assert_eq!(params.frame_rate(), PASSIVE);
    }

    fn apply_demand(
        rate: &CaptureFrameRate,
        demand: &Mutex<CadenceDemandState>,
        base: u32,
        update: impl FnOnce() -> Result<(), String>,
    ) -> Result<CadenceApply, String> {
        let target = demand.lock().unwrap().target_frame_rate(base);
        apply_cadence_target(rate, target, false, update)
    }

    #[test]
    fn flag_off_rotations_never_retry_the_cadence() {
        let base = NativeCaptureProfile::rewind(false).fps();
        let rate = CaptureFrameRate::new(base);
        let transition = Mutex::new(());
        let demand = Mutex::new(CadenceDemandState::default());
        let rotation_retry = || {
            retry_cadence_target(
                &rate,
                &transition,
                &demand,
                base,
                || false,
                |_| -> Result<(), String> { panic!("flag off never retries") },
            )
        };
        assert_eq!(rotation_retry(), Ok(CadenceRetry::NotNeeded));

        assert!(demand
            .lock()
            .unwrap()
            .acquire("clip", REWIND_SHARED_CLIP_FPS));
        assert_eq!(
            apply_demand(&rate, &demand, base, || panic!(
                "a Clip demands the base rate"
            )),
            Ok(CadenceApply::Unchanged)
        );
        assert_eq!(rotation_retry(), Ok(CadenceRetry::NotNeeded));

        assert!(demand.lock().unwrap().release("clip"));
        assert_eq!(
            apply_demand(&rate, &demand, base, || panic!(
                "the release keeps the base rate"
            )),
            Ok(CadenceApply::Unchanged)
        );
        // The check runs before the cadence lock is even tried.
        let _held = transition.lock().unwrap();
        assert_eq!(rotation_retry(), Ok(CadenceRetry::NotNeeded));
        assert_eq!(rate.applied(), Some(base));
    }

    #[test]
    fn a_failed_downshift_is_retried_once_per_rotation_until_it_applies() {
        let rate = CaptureFrameRate::new(PASSIVE);
        let transition = Mutex::new(());
        let demand = Mutex::new(CadenceDemandState::default());
        assert!(demand.lock().unwrap().acquire("clip", NATIVE_CAPTURE_FPS));
        assert_eq!(
            apply_demand(&rate, &demand, PASSIVE, || Ok(())),
            Ok(CadenceApply::Updated)
        );
        assert!(demand.lock().unwrap().release("clip"));
        assert!(apply_demand(&rate, &demand, PASSIVE, || Err("update failed".into())).is_err());
        assert_eq!(rate.applied(), None);

        let mut attempts = 0;
        for _ in 0..3 {
            let outcome = retry_cadence_target(
                &rate,
                &transition,
                &demand,
                PASSIVE,
                || false,
                |target| {
                    assert_eq!(target, PASSIVE);
                    attempts += 1;
                    apply_cadence_target(&rate, target, false, || Err("update failed again".into()))
                        .map(|_| ())
                },
            );
            assert_eq!(outcome, Err("update failed again".to_string()));
        }
        assert_eq!(attempts, 3, "one attempt per rotation, never a loop");
        assert_eq!(rate.applied(), None);

        assert_eq!(
            retry_cadence_target(
                &rate,
                &transition,
                &demand,
                PASSIVE,
                || false,
                |target| apply_cadence_target(&rate, target, false, || Ok(())).map(|_| ()),
            ),
            Ok(CadenceRetry::Updated)
        );
        assert_eq!(rate.applied(), Some(PASSIVE));
        assert_eq!(
            retry_cadence_target(
                &rate,
                &transition,
                &demand,
                PASSIVE,
                || false,
                |_| -> Result<(), String> { panic!("an applied rate needs no retry") },
            ),
            Ok(CadenceRetry::NotNeeded)
        );
    }

    #[test]
    fn a_cadence_retry_never_waits_and_follows_current_demand() {
        let rate = CaptureFrameRate::new(PASSIVE);
        let transition = Mutex::new(());
        let demand = Mutex::new(CadenceDemandState::default());
        rate.mark_unknown();
        let no_update = |_| -> Result<(), String> { panic!("no update expected") };

        let held = transition.lock().unwrap();
        assert_eq!(
            retry_cadence_target(&rate, &transition, &demand, PASSIVE, || false, no_update),
            Ok(CadenceRetry::Busy)
        );
        drop(held);

        assert_eq!(
            retry_cadence_target(&rate, &transition, &demand, PASSIVE, || true, no_update),
            Ok(CadenceRetry::Paused)
        );

        // A Clip that acquired since the failure sets the retry's target.
        assert!(demand.lock().unwrap().acquire("clip", NATIVE_CAPTURE_FPS));
        let mut retried_at = None;
        assert_eq!(
            retry_cadence_target(
                &rate,
                &transition,
                &demand,
                PASSIVE,
                || false,
                |target| {
                    retried_at = Some(target);
                    Ok(())
                },
            ),
            Ok(CadenceRetry::Updated)
        );
        assert_eq!(retried_at, Some(NATIVE_CAPTURE_FPS));
    }

    #[test]
    fn demand_state_reports_whether_any_clip_holds_a_demand() {
        let mut demand = CadenceDemandState::default();
        assert!(!demand.has_demand());
        assert!(demand.acquire("clip", NATIVE_CAPTURE_FPS));
        assert!(demand.has_demand());
        assert!(demand.release("clip"));
        assert!(!demand.has_demand());
    }

    #[test]
    fn effective_fps_window_reports_once_per_window() {
        let start = Instant::now();
        let mut window = EffectiveFpsWindow::new(start);
        for frame in 1..50 {
            assert!(window
                .note(start + Duration::from_millis(frame * 200))
                .is_none());
        }
        let (fps, samples, elapsed) = window
            .note(start + EFFECTIVE_FPS_WINDOW)
            .expect("the window closes at its length");
        assert_eq!(samples, 50);
        assert_eq!(elapsed, EFFECTIVE_FPS_WINDOW);
        assert!((fps - 5.0).abs() < 1e-9);
        assert!(window
            .note(start + EFFECTIVE_FPS_WINDOW + Duration::from_millis(200))
            .is_none());
    }

    #[test]
    fn only_rewind_producers_measure_effective_fps() {
        assert!(CaptureWatch::with_effective_fps(false)
            .effective_fps
            .is_none());
        assert!(CaptureWatch::with_effective_fps(true)
            .effective_fps
            .is_some());
    }
}
