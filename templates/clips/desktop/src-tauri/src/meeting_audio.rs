//! Mic left and call audio right, padded to the same meeting clock.

use crate::meetings_watcher::{MeetingsSessionSnapshot, MeetingsWatcherState};
use std::fs::{self, File, OpenOptions};
use std::io::{BufWriter, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock, PoisonError};
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Manager};

/// Both tracks are stored as 16 kHz mono 16-bit PCM: enough for speech and
/// for the transcription model, a third of the size of 48 kHz.
pub(crate) const TRACK_RATE: u32 = 16_000;
const BYTES_PER_SAMPLE: u64 = 2;
/// A gap shorter than this is buffer jitter, not missing audio.
const GAP_PAD_SAMPLES: u64 = TRACK_RATE as u64 / 2;
const MAX_TRACK_SAMPLES: u64 = 6 * 60 * 60 * TRACK_RATE as u64;
/// Shorter than this is a start that never really ran: nothing to upload.
const MIN_UPLOAD_SAMPLES: u64 = 2 * TRACK_RATE as u64;
const MIC_FILE: &str = "mic.pcm";
const SYSTEM_FILE: &str = "system.pcm";
const STEREO_FILE: &str = "meeting-audio.wav";
const OUTPUT_FILE: &str = "meeting-audio.m4a";
pub(crate) const UPLOAD_MIME_TYPE: &str = "video/mp4";

/// Linear resampler to [`TRACK_RATE`] that carries its position across
/// buffers, so a stream cut into callbacks resamples as one signal.
#[derive(Debug, Default)]
struct Resampler {
    src_rate: f64,
    /// Where the next output sample falls, in input samples from the start of
    /// the next buffer. -1.0..0.0 means between `prev` and that buffer's first.
    pos: f64,
    prev: f32,
    primed: bool,
}

impl Resampler {
    fn process(&mut self, input: &[f32], src_rate: f64, out: &mut Vec<i16>) {
        if input.is_empty() || !src_rate.is_finite() || src_rate < 1.0 {
            return;
        }
        if !self.primed || (src_rate - self.src_rate).abs() > 0.5 {
            self.src_rate = src_rate;
            self.pos = 0.0;
            self.prev = input[0];
            self.primed = true;
        }
        let step = self.src_rate / f64::from(TRACK_RATE);
        let len = input.len();
        let sample = |index: isize, prev: f32| -> f32 {
            if index < 0 {
                prev
            } else {
                input[index as usize]
            }
        };
        while self.pos <= (len - 1) as f64 {
            let base = self.pos.floor();
            let index = base as isize;
            let frac = (self.pos - base) as f32;
            let a = sample(index, self.prev);
            let b = if frac == 0.0 {
                a
            } else {
                sample(index + 1, self.prev)
            };
            out.push(to_i16(a + (b - a) * frac));
            self.pos += step;
        }
        self.pos -= len as f64;
        self.prev = input[len - 1];
    }
}

fn to_i16(sample: f32) -> i16 {
    let clamped = if sample.is_finite() {
        sample.clamp(-1.0, 1.0)
    } else {
        0.0
    };
    (clamped * f32::from(i16::MAX)) as i16
}

/// How much silence goes in front of a buffer that ends now, so the track
/// stays on the meeting clock. `written` and `now` are track samples.
pub(crate) fn silence_before(written: u64, now: u64, chunk: u64) -> u64 {
    let starts_at = now.saturating_sub(chunk);
    let gap = starts_at.saturating_sub(written);
    if gap >= GAP_PAD_SAMPLES {
        gap
    } else {
        0
    }
}

struct AudioBuffer {
    frames: Vec<f32>,
    rate: f64,
    end: Duration,
}

struct TrackWorker {
    sender: std::sync::mpsc::SyncSender<AudioBuffer>,
    thread: std::thread::JoinHandle<Result<u64, String>>,
}

pub(crate) struct TrackWriter {
    started: Instant,
    worker: Mutex<Option<TrackWorker>>,
    overflow: std::sync::atomic::AtomicBool,
}

fn write_track(file: File, buffers: std::sync::mpsc::Receiver<AudioBuffer>) -> Result<u64, String> {
    let mut out = BufWriter::with_capacity(256 * 1024, file);
    let mut resampler = Resampler::default();
    let mut converted = Vec::new();
    let mut written = 0;
    for buffer in buffers {
        converted.clear();
        resampler.process(&buffer.frames, buffer.rate, &mut converted);
        let now = (buffer.end.as_secs_f64() * f64::from(TRACK_RATE)) as u64;
        let pad = silence_before(written, now, converted.len() as u64);
        written += pad + converted.len() as u64;
        if written > MAX_TRACK_SAMPLES {
            return Err("meeting audio exceeds the six-hour limit".into());
        }
        let zeros = [0_u8; 8192];
        let mut remaining = pad * BYTES_PER_SAMPLE;
        while remaining > 0 {
            let n = remaining.min(zeros.len() as u64) as usize;
            out.write_all(&zeros[..n]).map_err(|e| e.to_string())?;
            remaining -= n as u64;
        }
        for sample in &converted {
            out.write_all(&sample.to_le_bytes())
                .map_err(|e| e.to_string())?;
        }
    }
    out.flush().map_err(|e| e.to_string())?;
    Ok(written)
}

impl TrackWriter {
    fn create(source: &'static str, path: PathBuf, started: Instant) -> Result<Self, String> {
        let file = OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(path)
            .map_err(|e| format!("meeting audio {source} file could not be created: {e}"))?;
        let (sender, receiver) = std::sync::mpsc::sync_channel(128);
        let thread = std::thread::Builder::new()
            .name(format!("meeting-{source}"))
            .spawn(move || write_track(file, receiver))
            .map_err(|e| e.to_string())?;
        Ok(Self {
            started,
            worker: Mutex::new(Some(TrackWorker { sender, thread })),
            overflow: std::sync::atomic::AtomicBool::new(false),
        })
    }

    pub(crate) fn write(&self, frames: &[f32], rate: f64) {
        use std::sync::atomic::Ordering;
        if frames.is_empty() || self.overflow.load(Ordering::Relaxed) {
            return;
        }
        let Ok(worker) = self.worker.try_lock() else {
            self.overflow.store(true, Ordering::Relaxed);
            return;
        };
        if let Some(worker) = worker.as_ref() {
            let buffer = AudioBuffer {
                frames: frames.to_vec(),
                rate,
                end: self.started.elapsed(),
            };
            if worker.sender.try_send(buffer).is_err() {
                self.overflow.store(true, Ordering::Relaxed);
            }
        }
    }

    fn finish(&self) -> Result<u64, String> {
        let worker = self
            .worker
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .take();
        let Some(worker) = worker else {
            return Err("meeting audio already stopped".into());
        };
        drop(worker.sender);
        let written = worker
            .thread
            .join()
            .map_err(|_| "meeting audio writer stopped")??;
        if self.overflow.load(std::sync::atomic::Ordering::Relaxed) {
            return Err("meeting audio capture was incomplete".into());
        }
        Ok(written)
    }
}

fn configured_server() -> &'static str {
    if cfg!(debug_assertions) {
        return "http://localhost:8094";
    }
    option_env!("VITE_CLIPS_DEFAULT_SERVER_URL")
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("https://clips.agent-native.com")
        .trim_end_matches('/')
}

fn upload_session(
    session: MeetingsSessionSnapshot,
    server: &str,
) -> Result<MeetingsSessionSnapshot, String> {
    if session.server_url.as_deref() != Some(server)
        || (session.auth_token.is_none() && session.session_cookie.is_none())
    {
        return Err(
            "meeting audio needs a signed-in session on the configured Clips server".into(),
        );
    }
    Ok(session)
}

fn session_for_app(app: &AppHandle) -> Result<MeetingsSessionSnapshot, String> {
    let session = app.state::<MeetingsWatcherState>().session_snapshot();
    upload_session(session, configured_server())
}

fn valid_recording_id(value: &str) -> bool {
    value.len() == 12 && value.bytes().all(|b| b.is_ascii_alphanumeric())
}

fn revocations() -> &'static tokio::sync::watch::Sender<()> {
    static SIGNAL: OnceLock<tokio::sync::watch::Sender<()>> = OnceLock::new();
    SIGNAL.get_or_init(|| tokio::sync::watch::channel(()).0)
}

pub(crate) fn revoke_uploads() {
    revocations().send_replace(());
}

async fn while_permitted<T>(
    mut revoked: tokio::sync::watch::Receiver<()>,
    work: impl std::future::Future<Output = Result<T, String>>,
) -> Result<T, String> {
    tokio::select! {
        biased;
        _ = revoked.changed() => Err("meeting audio settings or session changed".into()),
        result = work => result,
    }
}

struct Recorder {
    revoked: tokio::sync::watch::Receiver<()>,
    session: MeetingsSessionSnapshot,
    key: String,
    dir: PathBuf,
    mic: Arc<TrackWriter>,
    system: Arc<TrackWriter>,
}

fn recorder_slot() -> &'static Mutex<Option<Recorder>> {
    static SLOT: OnceLock<Mutex<Option<Recorder>>> = OnceLock::new();
    SLOT.get_or_init(|| Mutex::new(None))
}

/// The writers a meeting transcription that starts now should feed, if the
/// meeting keeps its audio.
pub(crate) fn active_tracks(key: Option<&str>) -> Option<(Arc<TrackWriter>, Arc<TrackWriter>)> {
    let key = key?;
    recorder_slot()
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .as_ref()
        .filter(|recorder| recorder.key == key)
        .map(|recorder| (recorder.mic.clone(), recorder.system.clone()))
}

/// Only letters, digits and dashes, so a key can name a folder.
fn valid_key(key: &str) -> bool {
    !key.is_empty() && key.len() <= 80 && key.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

fn audio_root(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_cache_dir()
        .map(|dir| dir.join("meeting-audio"))
        .map_err(|e| format!("no cache folder for meeting audio: {e}"))
}

static FAILED_CLEANUPS: Mutex<Vec<PathBuf>> = Mutex::new(Vec::new());

/// Removes a meeting-audio folder. Returns false when it is still on disk,
/// so a command can report that the audio was not cleaned up.
fn remove_dir_logged(dir: &Path) -> bool {
    let removed = match fs::remove_dir_all(dir) {
        Ok(()) => true,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => true,
        Err(error) => {
            eprintln!(
                "[meeting-audio] could not remove {}: {error}",
                dir.display()
            );
            false
        }
    };
    let mut failed = FAILED_CLEANUPS
        .lock()
        .unwrap_or_else(PoisonError::into_inner);
    failed.retain(|path| path != dir);
    if !removed {
        failed.push(dir.to_path_buf());
    }
    removed
}

fn cleanup_failed_before(dir: &Path) -> bool {
    FAILED_CLEANUPS
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .iter()
        .any(|path| path == dir)
}

fn remove_abandoned_dirs(root: &Path, startup: bool) {
    let entries = match fs::read_dir(root) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return,
        Err(error) => {
            eprintln!("[meeting-audio] cleanup failed: {error}");
            return;
        }
    };
    for entry in entries {
        match entry {
            Ok(entry) if startup || cleanup_failed_before(&entry.path()) => {
                remove_dir_logged(&entry.path());
            }
            Err(error) => eprintln!("[meeting-audio] could not read cache entry: {error}"),
            _ => {}
        }
    }
}

pub fn clear_abandoned_audio(app: &AppHandle) {
    match audio_root(app) {
        Ok(root) => remove_abandoned_dirs(&root, true),
        Err(error) => eprintln!("[meeting-audio] startup cleanup failed: {error}"),
    }
}

fn discard_recorder(recorder: Recorder) {
    let _ = recorder.mic.finish();
    let _ = recorder.system.finish();
    remove_dir_logged(&recorder.dir);
}

/// Starts keeping a meeting's audio, or carries on with the same meeting after
/// a pause. Returns false when the user turned keeping meeting audio off.
#[tauri::command]
pub fn meeting_audio_begin(app: AppHandle, meeting_key: String) -> Result<bool, String> {
    if !valid_key(&meeting_key) {
        return Err("invalid meeting audio key".into());
    }
    let mut slot = recorder_slot()
        .lock()
        .unwrap_or_else(PoisonError::into_inner);
    if !cfg!(target_os = "macos") || !crate::config::feature_config(&app).keep_meeting_audio {
        if let Some(previous) = slot.take() {
            discard_recorder(previous);
        }
        return Ok(false);
    }
    if slot
        .as_ref()
        .is_some_and(|current| current.key == meeting_key)
    {
        return Ok(true);
    }
    if let Some(previous) = slot.take() {
        discard_recorder(previous);
    }
    let revoked = revocations().subscribe();
    let session = session_for_app(&app)?;
    let root = audio_root(&app)?;
    remove_abandoned_dirs(&root, false);
    let dir = root.join(&meeting_key);
    fs::create_dir_all(&root).map_err(|e| format!("meeting audio folder: {e}"))?;
    let mut builder = fs::DirBuilder::new();
    #[cfg(unix)]
    {
        use std::os::unix::fs::DirBuilderExt;
        builder.mode(0o700);
    }
    builder
        .create(&dir)
        .map_err(|e| format!("meeting audio folder: {e}"))?;
    let started = Instant::now();
    let created = TrackWriter::create("mic", dir.join(MIC_FILE), started).and_then(|mic| {
        TrackWriter::create("system", dir.join(SYSTEM_FILE), started).map(|system| (mic, system))
    });
    let (mic, system) = match created {
        Ok(tracks) => tracks,
        Err(error) => {
            remove_dir_logged(&dir);
            return Err(error);
        }
    };
    *slot = Some(Recorder {
        revoked,
        session,
        key: meeting_key,
        dir,
        mic: Arc::new(mic),
        system: Arc::new(system),
    });
    eprintln!("[meeting-audio] keeping this meeting's audio");
    Ok(true)
}

/// Drops a meeting's audio without uploading it: the meeting failed to
/// start, or the app is quitting. No key drops whatever is kept.
#[tauri::command]
pub fn meeting_audio_discard(meeting_key: Option<String>) {
    if meeting_key.is_none() {
        revoke_uploads();
    }
    let mut slot = recorder_slot()
        .lock()
        .unwrap_or_else(PoisonError::into_inner);
    let matches = slot.as_ref().is_some_and(|current| {
        meeting_key
            .as_deref()
            .map_or(true, |key| key == current.key)
    });
    if matches {
        if let Some(recorder) = slot.take() {
            discard_recorder(recorder);
        }
    }
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MeetingAudioUploadResult {
    pub uploaded: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub skipped: Option<String>,
    pub duration_ms: u64,
    pub bytes: u64,
    /// True when the local audio files could not be deleted afterwards.
    /// The next meeting's start retries the removal.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub cleanup_failed: bool,
}

impl MeetingAudioUploadResult {
    fn skipped(reason: &str) -> Self {
        Self {
            uploaded: false,
            skipped: Some(reason.to_owned()),
            duration_ms: 0,
            bytes: 0,
            cleanup_failed: false,
        }
    }

    fn with_cleanup(mut self, removed: bool) -> Self {
        self.cleanup_failed = !removed;
        self
    }
}

/// Whether a meeting's tracks are worth uploading, and how long the file is.
pub(crate) fn upload_length(mic_samples: u64, system_samples: u64) -> Option<u64> {
    let longest = mic_samples.max(system_samples);
    (longest >= MIN_UPLOAD_SAMPLES).then_some(longest)
}

fn samples_to_ms(samples: u64) -> u64 {
    samples * 1000 / u64::from(TRACK_RATE)
}

/// The 44-byte header of a 16-bit PCM WAV file at [`TRACK_RATE`].
pub(crate) fn wav_header(channels: u16, frames: u64) -> Result<[u8; 44], String> {
    let block_align = u32::from(channels) * BYTES_PER_SAMPLE as u32;
    let data_bytes = u32::try_from(frames * u64::from(block_align))
        .map_err(|_| "meeting audio is too long for one WAV file".to_owned())?;
    let mut header = [0_u8; 44];
    header[0..4].copy_from_slice(b"RIFF");
    header[4..8].copy_from_slice(&(36 + data_bytes).to_le_bytes());
    header[8..12].copy_from_slice(b"WAVE");
    header[12..16].copy_from_slice(b"fmt ");
    header[16..20].copy_from_slice(&16_u32.to_le_bytes());
    header[20..22].copy_from_slice(&1_u16.to_le_bytes());
    header[22..24].copy_from_slice(&channels.to_le_bytes());
    header[24..28].copy_from_slice(&TRACK_RATE.to_le_bytes());
    header[28..32].copy_from_slice(&(TRACK_RATE * block_align).to_le_bytes());
    header[32..34].copy_from_slice(&(block_align as u16).to_le_bytes());
    header[34..36].copy_from_slice(&16_u16.to_le_bytes());
    header[36..40].copy_from_slice(b"data");
    header[40..44].copy_from_slice(&data_bytes.to_le_bytes());
    Ok(header)
}

/// Writes the two mono tracks as one stereo WAV, microphone left and system
/// audio right, `frames` long: the shorter track ends in silence. Done here
/// because the bundled ffmpeg is a minimal build without raw PCM input or a
/// channel-merging filter.
fn interleave_tracks(mic: &Path, system: &Path, output: &Path, frames: u64) -> Result<(), String> {
    use std::io::{BufReader, Read};
    let open = |path: &Path| -> Result<Option<BufReader<File>>, String> {
        match File::open(path) {
            Ok(file) => Ok(Some(BufReader::with_capacity(256 * 1024, file))),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
            Err(error) => Err(format!("meeting audio track could not be read: {error}")),
        }
    };
    let mut left = open(mic)?;
    let mut right = open(system)?;
    let file = File::create(output).map_err(|e| format!("meeting audio WAV: {e}"))?;
    let mut out = BufWriter::with_capacity(256 * 1024, file);
    let write_err = |e: std::io::Error| format!("meeting audio WAV write failed: {e}");
    out.write_all(&wav_header(2, frames)?).map_err(write_err)?;

    // Fills `buf` from the track, then silence once the track has ended.
    fn fill(track: &mut Option<BufReader<File>>, buf: &mut [u8]) -> Result<(), String> {
        let mut filled = 0;
        if let Some(reader) = track.as_mut() {
            while filled < buf.len() {
                let n = reader
                    .read(&mut buf[filled..])
                    .map_err(|e| format!("meeting audio track read failed: {e}"))?;
                if n == 0 {
                    break;
                }
                filled += n;
            }
        }
        buf[filled..].fill(0);
        Ok(())
    }

    const BLOCK_FRAMES: u64 = 16_384;
    let mut l = vec![0_u8; (BLOCK_FRAMES * BYTES_PER_SAMPLE) as usize];
    let mut r = vec![0_u8; (BLOCK_FRAMES * BYTES_PER_SAMPLE) as usize];
    let mut stereo = Vec::with_capacity(l.len() * 2);
    let mut remaining = frames;
    while remaining > 0 {
        let n = remaining.min(BLOCK_FRAMES) as usize;
        let bytes = n * BYTES_PER_SAMPLE as usize;
        fill(&mut left, &mut l[..bytes])?;
        fill(&mut right, &mut r[..bytes])?;
        stereo.clear();
        for (a, b) in l[..bytes].chunks_exact(2).zip(r[..bytes].chunks_exact(2)) {
            stereo.extend_from_slice(a);
            stereo.extend_from_slice(b);
        }
        out.write_all(&stereo).map_err(write_err)?;
        remaining -= n as u64;
    }
    out.flush().map_err(write_err)
}

/// The ffmpeg arguments that turn the stereo WAV into the uploaded m4a.
pub(crate) fn encode_args(input: &Path, output: &Path) -> Vec<String> {
    let mut args: Vec<String> = ["-nostdin", "-hide_banner", "-v", "error", "-y", "-i"]
        .iter()
        .map(|s| s.to_string())
        .collect();
    args.push(input.to_string_lossy().into_owned());
    args.extend(
        [
            "-vn",
            "-c:a",
            "aac",
            "-b:a",
            "64k",
            "-movflags",
            "+faststart",
            "-f",
            "mp4",
        ]
        .iter()
        .map(|s| s.to_string()),
    );
    args.push(output.to_string_lossy().into_owned());
    args
}

fn encode(dir: &Path, samples: u64) -> Result<PathBuf, String> {
    let mic = dir.join(MIC_FILE);
    let system = dir.join(SYSTEM_FILE);
    let stereo = dir.join(STEREO_FILE);
    interleave_tracks(&mic, &system, &stereo, samples)?;
    // The mono tracks are no longer needed once the stereo file exists.
    let _ = fs::remove_file(&mic);
    let _ = fs::remove_file(&system);
    let output = dir.join(OUTPUT_FILE);
    let ffmpeg = crate::native_screen::resolve_ffmpeg_path()
        .ok_or_else(|| "ffmpeg is not available to encode meeting audio".to_owned())?;
    let result = std::process::Command::new(ffmpeg)
        .args(encode_args(&stereo, &output))
        .output()
        .map_err(|e| format!("ffmpeg could not start: {e}"))?;
    let _ = fs::remove_file(&stereo);
    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr);
        return Err(format!(
            "ffmpeg could not encode meeting audio: {}",
            stderr.chars().take(400).collect::<String>()
        ));
    }
    Ok(output)
}

fn confirmed_target(body: &serde_json::Value, meeting_id: &str, recording_id: &str) -> bool {
    let target = body.get("result").unwrap_or(body);
    target["recordingId"] == recording_id
        && target["meetingId"] == meeting_id
        && target["layout"] == "mic-left-system-right"
}

/// Ends a meeting's audio: encodes it and uploads it to the meeting's
/// recording through the regular chunked upload. The files are deleted
/// whatever happens. An error leaves the transcript as it is.
#[tauri::command]
pub async fn meeting_audio_upload(
    app: AppHandle,
    meeting_key: String,
    meeting_id: String,
    recording_id: String,
) -> Result<MeetingAudioUploadResult, String> {
    let recorder = {
        let mut slot = recorder_slot()
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        if slot
            .as_ref()
            .is_some_and(|current| current.key == meeting_key)
        {
            slot.take()
        } else {
            None
        }
    };
    let Some(recorder) = recorder else {
        return Ok(MeetingAudioUploadResult::skipped("no-audio-kept"));
    };
    let dir = recorder.dir.clone();
    let revoked = recorder.revoked.clone();
    let work = async {
        if !valid_recording_id(&recording_id) {
            return Err("invalid meeting recording id".into());
        }
        let session = recorder.session;
        let output = tauri::async_runtime::spawn_blocking(move || {
            let mic = recorder.mic.finish();
            let system = recorder.system.finish();
            let Some(samples) = upload_length(mic?, system?) else {
                return Ok::<_, String>(None);
            };
            Ok(Some((
                encode(&recorder.dir, samples)?,
                samples_to_ms(samples),
            )))
        })
        .await
        .map_err(|e| format!("meeting audio encode task failed: {e}"))??;
        let Some((output, duration_ms)) = output else {
            return Ok(MeetingAudioUploadResult::skipped("too-short"));
        };
        let current = session_for_app(&app)?;
        if !crate::config::feature_config(&app).keep_meeting_audio
            || current.auth_token != session.auth_token
            || current.session_cookie != session.session_cookie
        {
            return Err("meeting audio settings or session changed".into());
        }
        let server = configured_server();
        let mut headers = reqwest::header::HeaderMap::new();
        headers.insert(
            "x-clips-meeting-id",
            meeting_id.parse().map_err(|_| "invalid meeting id")?,
        );
        let client = reqwest::Client::builder()
            .default_headers(headers)
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .map_err(|e| e.to_string())?;
        let mut request = client
            .post(format!("{server}/_agent-native/actions/mark-meeting-audio"))
            .header("X-Request-Source", "clips-desktop")
            .json(&serde_json::json!({ "meetingId": meeting_id, "recordingId": recording_id }));
        if let Some(token) = &session.auth_token {
            request = request.bearer_auth(token);
        }
        if let Some(cookie) = &session.session_cookie {
            request = request.header("Cookie", cookie);
        }
        let response = request.send().await.map_err(|e| e.to_string())?;
        if !response.status().is_success() {
            return Err(format!(
                "meeting audio target refused: {}",
                response.status()
            ));
        }
        let target: serde_json::Value = response.json().await.map_err(|e| e.to_string())?;
        if !confirmed_target(&target, &meeting_id, &recording_id) {
            return Err("meeting audio target was not confirmed".into());
        }
        let bytes = fs::metadata(&output).map_err(|e| e.to_string())?.len();
        crate::native_screen::upload_meeting_file(
            &client,
            server,
            &recording_id,
            session.auth_token.as_deref().unwrap_or_default(),
            session.session_cookie.as_deref().unwrap_or_default(),
            &output,
            UPLOAD_MIME_TYPE,
            u128::from(duration_ms),
            &recorder.revoked,
        )
        .await?;
        Ok(MeetingAudioUploadResult {
            uploaded: true,
            skipped: None,
            duration_ms,
            bytes,
            cleanup_failed: false,
        })
    };
    let result =
        tokio::time::timeout(Duration::from_secs(55), while_permitted(revoked, work)).await;
    let removed = remove_dir_logged(&dir);
    result
        .map_err(|_| "meeting audio upload timed out")?
        .map(|receipt| receipt.with_cleanup(removed))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn meeting_upload_requires_configured_origin_and_signed_in_session() {
        let server = "https://clips.example";
        let mut session = MeetingsSessionSnapshot {
            server_url: Some(server.into()),
            ..Default::default()
        };
        assert!(upload_session(session.clone(), server).is_err());
        session.auth_token = Some("example".into());
        assert!(upload_session(session.clone(), server).is_ok());
        session.server_url = Some("https://other.example".into());
        assert!(upload_session(session, server).is_err());
        assert!(valid_recording_id("aBc123def456"));
        assert!(!valid_recording_id("aBc123/ef456"));
    }

    #[tokio::test]
    async fn revocation_during_target_confirmation_prevents_media_upload() {
        let (signal, revoked) = tokio::sync::watch::channel(());
        let mut sent = false;
        let result = while_permitted(revoked, async {
            signal.send_replace(());
            tokio::task::yield_now().await;
            sent = true;
            Ok(())
        })
        .await;
        assert!(result.is_err());
        assert!(!sent);
    }

    #[test]
    fn confirms_only_the_matching_stereo_upload_target() {
        let target = serde_json::json!({
            "meetingId": "meeting",
            "recordingId": "recording",
            "layout": "mic-left-system-right",
        });
        assert!(confirmed_target(&target, "meeting", "recording"));
        let wrapped = serde_json::json!({ "result": target });
        assert!(confirmed_target(&wrapped, "meeting", "recording"));
        assert!(!confirmed_target(&wrapped, "different", "recording"));
        assert!(!confirmed_target(&wrapped, "meeting", "other"));
        assert!(!confirmed_target(
            &serde_json::Value::Null,
            "meeting",
            "recording"
        ));
    }

    #[test]
    fn only_the_meeting_that_started_capture_can_feed_the_tracks() {
        let root = std::env::temp_dir().join(format!("clips-retention-{}", std::process::id()));
        fs::create_dir(&root).unwrap();
        let started = Instant::now();
        let track = |name| Arc::new(TrackWriter::create(name, root.join(name), started).unwrap());
        *recorder_slot().lock().unwrap() = Some(Recorder {
            revoked: revocations().subscribe(),
            session: Default::default(),
            key: "meeting".into(),
            dir: root.clone(),
            mic: track("mic"),
            system: track("system"),
        });
        assert!(active_tracks(None).is_none());
        assert!(active_tracks(Some("other")).is_none());
        let (mic, system) = active_tracks(Some("meeting")).unwrap();
        mic.write(&[0.5; 10], 16_000.0);
        system.write(&[-0.5; 10], 16_000.0);
        meeting_audio_discard(Some("meeting".into()));
        assert!(active_tracks(Some("meeting")).is_none());
        assert!(!root.exists());
    }

    #[tokio::test]
    async fn final_chunk_carries_the_audio_and_confirms_its_byte_count() {
        use std::io::{BufRead, BufReader, Read};
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let server = format!("http://{}", listener.local_addr().unwrap());
        let receiver = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut request = BufReader::new(&stream);
            let mut line = String::new();
            request.read_line(&mut line).unwrap();
            assert!(line.starts_with("POST /api/uploads/recording/chunk?index=0&total=1&isFinal=1"));
            assert!(line.contains("durationMs=3000"));
            loop {
                line.clear();
                assert!(request.read_line(&mut line).unwrap() > 0);
                if line == "\r\n" {
                    break;
                }
            }
            let mut body = [0; 4];
            request.read_exact(&mut body).unwrap();
            assert_eq!(body, [1, 2, 3, 4]);
            let receipt = r#"{"ok":true,"finalized":true,"status":"ready","sourceSizeBytes":4,"durationMs":3000}"#;
            write!(
                stream,
                "HTTP/1.1 200 OK\r\nContent-Length: {}\r\n\r\n{receipt}",
                receipt.len()
            )
            .unwrap();
        });
        let file = std::env::temp_dir().join(format!("clips-upload-{}", std::process::id()));
        fs::write(&file, [1, 2, 3, 4]).unwrap();
        let (_signal, revoked) = tokio::sync::watch::channel(());
        let result = crate::native_screen::upload_meeting_file(
            &reqwest::Client::builder().no_proxy().build().unwrap(),
            &server,
            "recording",
            "",
            "",
            &file,
            UPLOAD_MIME_TYPE,
            3000,
            &revoked,
        )
        .await;
        fs::remove_file(file).unwrap();
        result.unwrap();
        receiver.join().unwrap();
    }

    #[test]
    fn incomplete_audio_is_never_uploaded() {
        let file = std::env::temp_dir().join(format!("clips-overflow-{}", std::process::id()));
        let writer = TrackWriter::create("mic", file.clone(), Instant::now()).unwrap();
        let guard = writer.worker.lock().unwrap();
        writer.write(&[0.5; 10], 16_000.0);
        drop(guard);
        assert!(writer.finish().unwrap_err().contains("incomplete"));
        fs::remove_file(file).unwrap();
    }

    #[test]
    fn same_rate_passes_samples_through() {
        let mut resampler = Resampler::default();
        let mut out = Vec::new();
        resampler.process(&[0.0, 0.5, -0.5, 1.0], 16_000.0, &mut out);
        resampler.process(&[0.25], 16_000.0, &mut out);
        assert_eq!(
            out,
            vec![0, i16::MAX / 2, -(i16::MAX / 2), i16::MAX, i16::MAX / 4]
        );
    }

    #[test]
    fn downsampling_keeps_the_rate_across_buffers() {
        let mut resampler = Resampler::default();
        let mut out = Vec::new();
        // One second of 48 kHz in uneven buffers is one second of 16 kHz.
        let second = vec![0.1_f32; 48_000];
        for chunk in second.chunks(441) {
            resampler.process(chunk, 48_000.0, &mut out);
        }
        assert!((out.len() as i64 - 16_000).abs() <= 1, "{}", out.len());
        assert!(out.iter().all(|&s| s == to_i16(0.1)));
    }

    #[test]
    fn upsampling_interpolates_between_buffers() {
        let mut resampler = Resampler::default();
        let mut out = Vec::new();
        resampler.process(&[0.0], 8_000.0, &mut out);
        resampler.process(&[1.0], 8_000.0, &mut out);
        // 0.0, halfway, 1.0
        assert_eq!(out, vec![0, to_i16(0.5), i16::MAX]);
    }

    #[test]
    fn clamps_and_zeroes_bad_samples() {
        assert_eq!(to_i16(2.0), i16::MAX);
        assert_eq!(to_i16(-2.0), -i16::MAX);
        assert_eq!(to_i16(f32::NAN), 0);
    }

    #[test]
    fn pads_only_real_gaps() {
        // On time, and jitter under half a second, adds nothing.
        assert_eq!(silence_before(16_000, 17_000, 1_000), 0);
        assert_eq!(silence_before(16_000, 20_000, 1_000), 0);
        // A source that starts two seconds late gets two seconds of silence.
        assert_eq!(silence_before(0, 33_000, 1_000), 32_000);
        // A pause of a minute is a minute of silence.
        assert_eq!(silence_before(16_000, 16_000 * 61 + 500, 500), 16_000 * 60);
        // A track ahead of the clock is never cut.
        assert_eq!(silence_before(50_000, 20_000, 1_000), 0);
    }

    #[test]
    fn upload_needs_two_seconds_of_audio() {
        assert_eq!(upload_length(0, 0), None);
        assert_eq!(upload_length(31_999, 0), None);
        assert_eq!(upload_length(32_000, 10), Some(32_000));
        assert_eq!(upload_length(100, 48_000), Some(48_000));
        assert_eq!(samples_to_ms(48_000), 3_000);
    }

    #[test]
    fn meeting_keys_name_a_folder() {
        assert!(valid_key("3f2a9c4e-1b2d-4c5e-8f90-123456789abc"));
        assert!(!valid_key(""));
        assert!(!valid_key("../escape"));
        assert!(!valid_key("a/b"));
        assert!(!valid_key(&"a".repeat(81)));
    }

    #[test]
    fn encodes_the_stereo_wav_to_m4a() {
        let args = encode_args(Path::new("/tmp/m/in.wav"), Path::new("/tmp/m/out.m4a"));
        let input = args.iter().position(|a| a == "-i").unwrap();
        assert_eq!(args[input + 1], "/tmp/m/in.wav");
        assert!(args.windows(2).any(|w| w[0] == "-c:a" && w[1] == "aac"));
        assert_eq!(args.last().unwrap(), "/tmp/m/out.m4a");
    }

    #[test]
    fn wav_header_describes_the_data() {
        let header = wav_header(2, 16_000).unwrap();
        assert_eq!(&header[0..4], b"RIFF");
        assert_eq!(u16::from_le_bytes([header[22], header[23]]), 2);
        assert_eq!(
            u32::from_le_bytes(header[24..28].try_into().unwrap()),
            16_000
        );
        assert_eq!(
            u32::from_le_bytes(header[40..44].try_into().unwrap()),
            64_000
        );
        assert!(wav_header(2, u64::from(u32::MAX)).is_err());
    }

    #[test]
    fn writer_keeps_tracks_on_the_meeting_clock() {
        let dir =
            std::env::temp_dir().join(format!("clips-meeting-audio-test-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let started = Instant::now() - Duration::from_secs(3);
        let writer = TrackWriter::create("mic", dir.join("mic.pcm"), started).unwrap();
        // The first buffer arrives three seconds in: silence fills the start.
        writer.write(&vec![0.5; 1_600], 16_000.0);
        let samples = writer.finish().unwrap();
        assert!(samples >= 3 * 16_000 - 100, "{samples}");
        let bytes = fs::metadata(dir.join("mic.pcm")).unwrap().len();
        assert_eq!(bytes, samples * BYTES_PER_SAMPLE);
        // Writes after finishing are ignored.
        writer.write(&[0.5; 10], 16_000.0);
        assert!(writer.finish().is_err());

        // The system track is shorter (missing here): it ends in silence,
        // and the microphone is the left channel.
        let wav = dir.join("out.wav");
        interleave_tracks(&dir.join("mic.pcm"), &dir.join("system.pcm"), &wav, samples).unwrap();
        let bytes = fs::read(&wav).unwrap();
        assert_eq!(bytes.len() as u64, 44 + samples * 4);
        let last = &bytes[bytes.len() - 4..];
        assert_eq!(i16::from_le_bytes([last[0], last[1]]), to_i16(0.5));
        assert_eq!(i16::from_le_bytes([last[2], last[3]]), 0);
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn startup_removes_recent_crash_audio_without_waiting_for_another_meeting() {
        let root = std::env::temp_dir().join(format!("clips-crash-{}", std::process::id()));
        let dir = root.join("interrupted");
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join(MIC_FILE), [0_u8; 4]).unwrap();
        remove_abandoned_dirs(&root, false);
        assert!(dir.exists());
        remove_abandoned_dirs(&root, true);
        assert!(!dir.exists());
        fs::remove_dir(root).unwrap();
    }

    #[test]
    fn a_folder_whose_removal_failed_is_retried_on_the_next_start_whatever_its_age() {
        let root = std::env::temp_dir().join(format!("meeting-audio-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let old = root.join("previous-meeting");
        fs::create_dir_all(&old).unwrap();
        fs::write(old.join("mic.pcm"), [0u8; 4]).unwrap();
        FAILED_CLEANUPS
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push(old.clone());

        remove_abandoned_dirs(&root, false);

        assert!(!old.exists());
        assert!(!cleanup_failed_before(&old));
        let _ = fs::remove_dir_all(&root);
    }
}
