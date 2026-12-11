import { invoke } from "@tauri-apps/api/core";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";

import {
  waitForAcceptedRecordingAfterFinalizeError,
  waitForReadyRecordingAfterFinalizeError,
} from "../../../shared/finalize-recovery";
import {
  captureFrameRate,
  trackReportedCaptureFrameRate,
  type CaptureQuality,
  type CaptureStartClockSource,
  type RecordingCaptureMetadata,
} from "../../../shared/recording-capture";
import { classifyUploadResponseError } from "../../../shared/recording-core";
import { desktopRecoveryCopy } from "../i18n/en-US";
import type { LocalRecordingMode } from "../shared/config";
import { createAudioCue, type AudioCue } from "./audio-cue";
import { createCameraCompositeStream } from "./camera-composite";
import {
  loadCameraCutoutPreference,
  subscribeCameraCutoutPreference,
} from "./camera-cutout-preference";
import { setTakeClipLimitMs } from "./clip-duration-limit";
import { loadCountdownPreference } from "./countdown-preference";
import { finalizeAfterDurableBackup } from "./finalization-guard";
import {
  createLocalRecordingFolderName,
  exportBlobChunksToLocalRecordingFile,
  prepareLocalRecordingExport,
  type LocalBlobExportResult,
  type LocalRecordingExportHandle,
  type LocalExportedFile,
  type LocalRecordingTarget,
} from "./local-export";
import {
  buildDesktopDisplayMediaOptions,
  getAudioStreamWithFallback,
  getCameraStreamWithFallback,
  shouldRequestSystemAudio,
} from "./media-capture-constraints";
import { nativeCaptureError } from "./native-capture-errors";
import { submitNativeNotification } from "./native-notification";
import { planNativeFullscreenWarmOverlap } from "./native-recording-warm";
import {
  createPauseTransitionQueue,
  type PauseTransitionQueue,
} from "./pause-transition";
import {
  type PreparingOverlay,
  showPreparingAfterCountdown,
} from "./preparing-after-countdown";
import { reconcileProcessingBackup } from "./processing-backup-recovery";
import {
  classifyRecordFirstOpenFailure,
  RecordFirstHandoffResetError,
  recordFirstSourceHeadSha256,
  stageRecordFirstFile,
  type RecordFirstFile,
} from "./record-first";
import { RECORDER_MIC_TRACK_ENDED_EVENT } from "./recorder-events";
import {
  RECORDER_DISCARD_EVENT,
  recorderStopTargetsRecording,
} from "./recorder-events";
import { recordingClockState } from "./recording-clock";
import {
  buildCreateRecordingRequestHeaders,
  buildCreateRecordingRequestBody,
  RECORDING_SERVER_UNAVAILABLE,
  RECORDING_SESSION_EXPIRED,
  isStorageSetupDenial,
  notifyStorageSetupRequired,
  type NativeRecordingRequestOptions,
} from "./recording-request";
import {
  boundedCleanup,
  guardRecordingStart,
  RECORDING_START_TIMEOUT_MS,
  RecordingStartCancelledError,
  RecordingStartTimeoutError,
  RecordingTeardownUnconfirmedError,
} from "./recording-start-guard";
import { buildCaptureTitle, type CaptureTitleResult } from "./recording-title";
import { prepareRewindRecordingStart } from "./rewind-recording-start";
import { singleFlight } from "./single-flight";
import {
  startTranscriptionCapture,
  shouldStartLocalRecordingTranscription,
  type CapturedTranscript,
  type TranscriptionCapture,
} from "./transcription-capture";
import {
  buildStreamingReplayPlan,
  planStreamingRecovery,
  retryAttemptIdAfterRestartSignal,
  retryAttemptIdAfterResumeResponse,
  retryConflictDelay,
  type UploadResumeResponse,
} from "./upload-recovery";
import {
  parseFinalizeReceipt,
  verifyFinalizeReceipt,
  type FinalizeReceipt,
} from "./upload-verification";
import { shouldResampleVideoForUpload } from "./upload-video-stream";

export type { LocalExportedFile } from "./local-export";
export { planNativeFullscreenWarmOverlap } from "./native-recording-warm";

export type CaptureMode = "screen" | "screen-camera" | "camera";
export type CaptureSource = "full-screen" | "window" | "region";

export interface RegionCaptureRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const NATIVE_FULLSCREEN_RECORDING_FLAG = "clips:native-fullscreen-recording";
const DEV_SYNTHETIC_CAPTURE_FLAG = "clips:dev-synthetic-capture";
const LEGACY_DEV_REAL_CAPTURE_FLAG = "clips:dev-real-capture";
const LIVE_UPLOAD_CHUNK_MS = 2_000;
const NATIVE_FULLSCREEN_SEGMENT_MS = 5 * 60_000;
const NATIVE_FULLSCREEN_MIME_TYPE = "video/mp4";
const MEDIA_RECORDER_STOP_TIMEOUT_MS = 15_000;
const GCS_CHUNK_ALIGN_BYTES = 256 * 1024;
export const STREAM_CHUNK_BYTES = 15 * GCS_CHUNK_ALIGN_BYTES;

type UploadMode = "streaming" | "buffered";
const CLOUD_CAPTURE_FRAME_RATE = 24;
const CLOUD_CAPTURE_MAX_WIDTH = 1920;
const CLOUD_CAPTURE_MAX_HEIGHT = 1080;
const CLOUD_RECORDING_MAX_LONG_EDGE = 1920;
const CLOUD_RECORDING_VIDEO_BITRATE_BPS = 8_000_000;
const CLOUD_RECORDING_AUDIO_BITRATE_BPS = 128_000;
const TRANSCRIPT_SAVE_TIMEOUT_MS = 8_000;
const FINALIZING_RESULT_STORAGE_KEY = "clips-finalizing-result";
const NO_SPEECH_TRANSCRIPT_FAILURE =
  "No speech was captured during this recording. If you spoke or played system audio, check System Audio, Microphone input, Speech Recognition permission, and the selected mic, then retry transcription.";
const TRANSCRIPTION_START_FAILURE =
  "macOS Speech recognition could not start for this recording. Check Speech Recognition, System Audio, and Microphone permissions, then retry transcription.";

function throwIfRecordingStartAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new RecordingStartCancelledError();
}

function stopMediaStream(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // coercion-ok: stopping an already-ended capture track is best-effort cleanup.
    }
  });
}

function startBrowserMicLevelEmitter(stream: MediaStream): () => void {
  const AudioContextCtor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextCtor) return () => {};

  let context: AudioContext;
  try {
    context = new AudioContextCtor();
  } catch {
    return () => {};
  }
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 256;
  const data = new Uint8Array(analyser.fftSize);
  source.connect(analyser);
  void context.resume().catch(() => {});

  let stopped = false;
  let frame = 0;
  let trackEnded = false;
  const microphoneTracks = stream.getAudioTracks();
  const handleTrackEnded = () => {
    if (stopped || trackEnded) return;
    trackEnded = true;
    emit(RECORDER_MIC_TRACK_ENDED_EVENT, {}).catch(() => {});
  };
  microphoneTracks.forEach((track) =>
    track.addEventListener("ended", handleTrackEnded),
  );
  const tick = () => {
    if (stopped) return;
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const sample of data) {
      const centered = (sample - 128) / 128;
      sum += centered * centered;
    }
    emit("voice:audio-level", {
      level: Math.min(1, Math.sqrt(sum / data.length) * 2),
      source: "mic",
    }).catch(() => {});
    frame = window.requestAnimationFrame(tick);
  };
  frame = window.requestAnimationFrame(tick);

  return () => {
    stopped = true;
    microphoneTracks.forEach((track) =>
      track.removeEventListener("ended", handleTrackEnded),
    );
    window.cancelAnimationFrame(frame);
    source.disconnect();
    analyser.disconnect();
    void context.close().catch(() => {});
  };
}

function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const platform =
    (navigator as { userAgentData?: { platform?: string } }).userAgentData
      ?.platform ||
    navigator.platform ||
    navigator.userAgent;
  return /mac/i.test(platform);
}

export function shouldUseNativeFullscreenRecording(
  source: CaptureSource | undefined,
): boolean {
  if (source !== "full-screen" && source !== "region") return false;
  if (typeof localStorage === "undefined") return false;
  const saved = localStorage.getItem(NATIVE_FULLSCREEN_RECORDING_FLAG);
  if (saved !== null) {
    return saved === "1" || saved === "true";
  }
  return isMacPlatform();
}

export function shouldUseNativeWindowRecording(
  source: CaptureSource | undefined,
): boolean {
  return source === "window" && isMacPlatform();
}

function shouldSaveLocalTranscriptionStartupFailure(): boolean {
  return isMacPlatform();
}

function shouldUseDevSyntheticCapture(): boolean {
  if (!import.meta.env.DEV) return false;
  if (typeof localStorage === "undefined") return false;

  const synthetic = localStorage.getItem(DEV_SYNTHETIC_CAPTURE_FLAG);
  if (synthetic !== null) {
    return synthetic === "1" || synthetic === "true";
  }

  const legacyRealCapture = localStorage.getItem(LEGACY_DEV_REAL_CAPTURE_FLAG);
  return legacyRealCapture === "0" || legacyRealCapture === "false";
}

export interface StartParams {
  serverUrl: string;
  mode: CaptureMode;
  captureQuality?: CaptureQuality;
  source?: CaptureSource;
  cameraId?: string;
  cameraLabel?: string;
  micId?: string;
  micLabel?: string;
  authToken?: string;
  cookie?: string;
  micOn: boolean;
  cameraOn: boolean;
  systemAudioOn?: boolean;
  voiceCleanupEnabled?: boolean;
  lookbackEnabled?: boolean;
  richTracks?: boolean;
  signal?: AbortSignal;
  maxDurationMs?: number;
  displayId?: number;
  confirmBegin?: () => Promise<void>;
  localRecordingMode?: LocalRecordingMode;
  preAcquiredCameraStream?: MediaStream | null;
  preAcquiredDisplayStream?: MediaStream | null;
  preAcquiredAudioStream?: MediaStream | null;
  pendingTranscriptionTeardown?: Promise<void> | null;
  countdownAttemptId?: string;
  onCaptureIdentityAvailable?: (captureIdentity: string) => void;
  onRecordingIdChosen?: (recordingId: string) => void;
  onCaptureStartAttempted?: (recordingId: string | null) => void;
  onCaptureStartRequested?: (
    recordingId: string | null,
    captureIdentity?: string | null,
  ) => void;
  onCaptureStartFailed?: (recordingId: string) => void;
  onStartupAbortStop?: (
    recordingId: string,
    stopPromise: Promise<RecorderStopResult>,
  ) => void;
}

const REWIND_CLIP_ORIGINS_KEY = "clips.rewindClipOrigins.v1";

export interface RewindClipOrigin {
  recordingId: string;
  startedAt: string;
  includeMicrophone: boolean;
  includeSystemAudio: boolean;
  rememberedAt: string;
}

const inMemoryRewindClipOrigins = new Map<string, RewindClipOrigin>();
const forgottenRewindClipOrigins = new Set<string>();

function readRewindClipOrigins(): Record<string, RewindClipOrigin> {
  const origins: Record<string, RewindClipOrigin> = {};
  let serialized: string | null;
  try {
    serialized = localStorage.getItem(REWIND_CLIP_ORIGINS_KEY);
  } catch (error) {
    throw new Error(
      `Earlier screen-time capture details could not be read: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized || "{}");
  } catch (error) {
    throw new Error(
      `Earlier screen-time capture details are unreadable: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    for (const [recordingId, value] of Object.entries(parsed)) {
      if (!value || typeof value !== "object") continue;
      const origin = value as RewindClipOrigin;
      if (
        typeof origin.startedAt !== "string" ||
        typeof origin.rememberedAt !== "string" ||
        !Number.isFinite(Date.parse(origin.rememberedAt)) ||
        typeof origin.includeMicrophone !== "boolean" ||
        typeof origin.includeSystemAudio !== "boolean"
      ) {
        continue;
      }
      origins[recordingId] = origin;
    }
  } else {
    throw new Error("Earlier screen-time capture details are unreadable.");
  }
  for (const [recordingId, origin] of inMemoryRewindClipOrigins) {
    if (!forgottenRewindClipOrigins.has(recordingId)) {
      origins[recordingId] = origin;
    }
  }
  for (const recordingId of forgottenRewindClipOrigins)
    delete origins[recordingId];
  return origins;
}

function writeRewindClipOrigins(
  origins: Record<string, RewindClipOrigin>,
): boolean {
  try {
    localStorage.setItem(REWIND_CLIP_ORIGINS_KEY, JSON.stringify(origins));
    for (const recordingId of Object.keys(origins))
      inMemoryRewindClipOrigins.delete(recordingId);
    forgottenRewindClipOrigins.clear();
    return true;
  } catch (error) {
    console.warn("Could not save earlier screen-time capture details:", error);
    return false;
  }
}

export function rememberRewindClipOrigin(origin: RewindClipOrigin): void {
  let origins: Record<string, RewindClipOrigin>;
  try {
    origins = readRewindClipOrigins();
  } catch (error) {
    console.warn(
      "Could not read saved earlier screen-time details; keeping the new capture details in memory.",
      error,
    );
    origins = Object.fromEntries(
      [...inMemoryRewindClipOrigins].filter(
        ([recordingId]) => !forgottenRewindClipOrigins.has(recordingId),
      ),
    );
  }
  origins[origin.recordingId] = origin;
  if (!writeRewindClipOrigins(origins))
    inMemoryRewindClipOrigins.set(origin.recordingId, origin);
  forgottenRewindClipOrigins.delete(origin.recordingId);
}

export function getRewindClipOrigin(
  recordingId: string,
): RewindClipOrigin | null {
  if (forgottenRewindClipOrigins.has(recordingId)) return null;
  const savedInMemory = inMemoryRewindClipOrigins.get(recordingId);
  if (savedInMemory) return savedInMemory;
  return readRewindClipOrigins()[recordingId] ?? null;
}

export function forgetRewindClipOrigin(recordingId: string): void {
  let origins: Record<string, RewindClipOrigin>;
  try {
    origins = readRewindClipOrigins();
  } catch (error) {
    console.warn(
      "Could not read saved earlier screen-time details while clearing a capture.",
      error,
    );
    inMemoryRewindClipOrigins.delete(recordingId);
    forgottenRewindClipOrigins.add(recordingId);
    return;
  }
  if (!origins[recordingId]) return;
  delete origins[recordingId];
  inMemoryRewindClipOrigins.delete(recordingId);
  forgottenRewindClipOrigins.add(recordingId);
  if (writeRewindClipOrigins(origins))
    forgottenRewindClipOrigins.delete(recordingId);
}

export function forgetRewindClipOriginIfNoRequest(
  recordingId: string | null,
  seconds: number,
): void {
  if (recordingId && !(seconds > 0)) forgetRewindClipOrigin(recordingId);
}

function rememberRewindClipOriginForStart(
  recordingId: string,
  params: StartParams,
): void {
  if (!params.lookbackEnabled) return;
  const startedAt = new Date().toISOString();
  rememberRewindClipOrigin({
    recordingId,
    startedAt,
    includeMicrophone: params.micOn,
    includeSystemAudio: shouldRequestSystemAudio(
      params.mode !== "camera",
      params.systemAudioOn,
    ),
    rememberedAt: startedAt,
  });
}

export const RESTART_CAPTURE_ENDED_MESSAGE =
  "Screen sharing ended — start a new recording.";

export interface RestartHandoff {
  displayStream: MediaStream | null;
  audioStream: MediaStream | null;
  transcriptionTornDown?: Promise<void> | null;
}

export interface RecorderHandle {
  getCaptureInfo(): RecorderCaptureInfo | null;
  stop(): Promise<RecorderStopResult>;
  cancel(): Promise<void>;
  discardForRestart(): Promise<RestartHandoff>;
}

export interface RecorderCaptureInfo {
  recordingId: string;
  captureMode: CaptureQuality;
  requestedFrameRate: number;
  trackReportedFrameRate: number | null;
  observedFrameRate: number | null;
  startedAtMs: number;
  startUncertaintyMs: number;
}

function captureInfo({
  recordingId,
  captureMode,
  startedAtMs,
  source,
  trackReportedFrameRate,
  startUncertaintyMs = 0,
}: {
  recordingId: string;
  captureMode: CaptureQuality;
  startedAtMs: number;
  source?: MediaStream | MediaStreamTrack | null;
  trackReportedFrameRate?: number | null;
  startUncertaintyMs?: number;
}): RecorderCaptureInfo | null {
  if (!recordingId || startedAtMs <= 0) return null;
  return {
    recordingId,
    captureMode,
    requestedFrameRate: captureFrameRate(captureMode),
    trackReportedFrameRate:
      trackReportedFrameRate === undefined
        ? trackReportedCaptureFrameRate(source)
        : trackReportedFrameRate,
    observedFrameRate: null,
    startedAtMs,
    startUncertaintyMs,
  };
}

function recordingCaptureMetadata({
  captureMode,
  source,
  width,
  height,
  startedAtMs = null,
  startUncertaintyMs = null,
  startClockSource = null,
}: {
  captureMode: CaptureQuality;
  source?: MediaStream | MediaStreamTrack | null;
  width?: number | null;
  height?: number | null;
  startedAtMs?: number | null;
  startUncertaintyMs?: number | null;
  startClockSource?: CaptureStartClockSource | null;
}): RecordingCaptureMetadata {
  const track =
    source && "getVideoTracks" in source
      ? source.getVideoTracks()[0]
      : (source as MediaStreamTrack | null | undefined);
  const settings = track?.getSettings();
  const positive = (value: unknown): number | null =>
    typeof value === "number" && Number.isFinite(value) && value > 0
      ? value
      : null;
  return {
    captureMode,
    requestedFrameRate: captureFrameRate(captureMode),
    trackReportedFrameRate: trackReportedCaptureFrameRate(source),
    observedFrameRate: null,
    width: positive(width) ?? positive(settings?.width),
    height: positive(height) ?? positive(settings?.height),
    startedAtMs: positive(startedAtMs),
    startUncertaintyMs:
      typeof startUncertaintyMs === "number" &&
      Number.isFinite(startUncertaintyMs) &&
      startUncertaintyMs >= 0
        ? startUncertaintyMs
        : null,
    startClockSource,
  };
}

export interface RecorderStopResult {
  recordingId: string;
  viewUrl: string;
  localOnly?: boolean;
  localFolder?: string;
  localFiles?: LocalExportedFile[];
}

interface NativeFullscreenStartInfo {
  recordingId: string;
  width: number | null;
  height: number | null;
  frameRate: number;
  startedAtMs: number;
  startUncertaintyMs: number;
}

export interface PendingBrowserRecordingUpload {
  kind: "browser";
  recordingId: string;
  serverUrl: string;
  durationMs: number;
  width?: number | null;
  height?: number | null;
  bytes: number;
  hasAudio: boolean;
  hasCamera: boolean;
  savedAt: string;
  lastAttemptAt?: string | null;
  lastError?: string | null;
  retryCount: number;
  chunkCount: number;
  mimeType: string;
  uploadAttemptId?: string | null;
}

function streamFromTracks(tracks: MediaStreamTrack[]): MediaStream {
  const stream = new MediaStream();
  tracks.forEach((track) => stream.addTrack(track));
  return stream;
}

function positiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function evenDimension(value: number): number {
  return Math.max(2, Math.floor(value / 2) * 2);
}

function scaledVideoDimensions(
  width: number,
  height: number,
): { width: number; height: number } {
  const longSide = Math.max(width, height);
  const scale = Math.min(1, CLOUD_RECORDING_MAX_LONG_EDGE / longSide);
  return {
    width: evenDimension(width * scale),
    height: evenDimension(height * scale),
  };
}

function videoTrackDimensions(stream: MediaStream): {
  width: number | null;
  height: number | null;
} {
  const settings = stream.getVideoTracks()[0]?.getSettings();
  return {
    width: positiveNumber(settings?.width) ? Math.round(settings.width) : null,
    height: positiveNumber(settings?.height)
      ? Math.round(settings.height)
      : null,
  };
}

interface UploadOptimizedVideoStream {
  stream: MediaStream;
  cleanup(): void;
}

function createUploadOptimizedVideoStream(
  source: MediaStream,
  frameRate = CLOUD_CAPTURE_FRAME_RATE,
): UploadOptimizedVideoStream {
  const sourceTrack = source.getVideoTracks()[0];
  if (
    !sourceTrack ||
    typeof document === "undefined" ||
    typeof document.createElement !== "function"
  ) {
    return { stream: source, cleanup() {} };
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx || typeof canvas.captureStream !== "function") {
    return { stream: source, cleanup() {} };
  }

  const sourceSize = videoTrackDimensions(source);
  if (
    !shouldResampleVideoForUpload(sourceSize, CLOUD_RECORDING_MAX_LONG_EDGE)
  ) {
    return { stream: source, cleanup() {} };
  }
  const initial = scaledVideoDimensions(
    sourceSize.width ?? 1280,
    sourceSize.height ?? 720,
  );
  canvas.width = initial.width;
  canvas.height = initial.height;

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.srcObject = source;
  video.style.position = "fixed";
  video.style.left = "-10000px";
  video.style.top = "0";
  video.style.width = "1px";
  video.style.height = "1px";
  video.style.opacity = "0";
  video.style.pointerEvents = "none";
  document.body.appendChild(video);
  const play = () => video.play().catch(() => undefined);
  video.addEventListener("loadedmetadata", play);
  void play();

  const resizeCanvas = () => {
    const width = positiveNumber(video.videoWidth)
      ? video.videoWidth
      : (videoTrackDimensions(source).width ?? canvas.width);
    const height = positiveNumber(video.videoHeight)
      ? video.videoHeight
      : (videoTrackDimensions(source).height ?? canvas.height);
    const next = scaledVideoDimensions(width, height);
    if (canvas.width !== next.width) canvas.width = next.width;
    if (canvas.height !== next.height) canvas.height = next.height;
  };

  const draw = () => {
    resizeCanvas();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    try {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    } catch {
      // Source metadata may not be ready for the first tick.
    }
  };

  const stream = canvas.captureStream(frameRate);
  const interval = window.setInterval(draw, Math.round(1000 / frameRate));
  draw();

  return {
    stream,
    cleanup() {
      window.clearInterval(interval);
      stream.getTracks().forEach((track) => track.stop());
      video.removeEventListener("loadedmetadata", play);
      video.pause();
      video.srcObject = null;
      video.remove();
    },
  };
}

function mediaRecorderOptions(
  mimeType: string,
  includeBitrateBudget: boolean,
): MediaRecorderOptions | undefined {
  const options: MediaRecorderOptions = {};
  if (mimeType) options.mimeType = mimeType;
  if (includeBitrateBudget) {
    options.videoBitsPerSecond = CLOUD_RECORDING_VIDEO_BITRATE_BPS;
    options.audioBitsPerSecond = CLOUD_RECORDING_AUDIO_BITRATE_BPS;
  }
  return Object.keys(options).length > 0 ? options : undefined;
}

function createCloudMediaRecorder(
  stream: MediaStream,
  mimeType: string,
): MediaRecorder {
  let lastError: unknown = null;
  for (const includeBitrateBudget of [true, false]) {
    try {
      return new MediaRecorder(
        stream,
        mediaRecorderOptions(mimeType, includeBitrateBudget),
      );
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

interface RecordingAudio {
  tracks: MediaStreamTrack[];
  cleanup: () => void;
}

function buildRecordingAudio(
  micTracks: MediaStreamTrack[],
  systemTracks: MediaStreamTrack[],
): RecordingAudio {
  if (!micTracks.length) {
    return {
      tracks: systemTracks,
      cleanup() {},
    };
  }
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) {
    return { tracks: micTracks, cleanup() {} };
  }
  const ctx: AudioContext = new AudioCtx();
  const destination = ctx.createMediaStreamDestination();
  for (const tracks of [micTracks, systemTracks]) {
    if (!tracks.length) continue;
    ctx.createMediaStreamSource(new MediaStream(tracks)).connect(destination);
  }
  return {
    tracks: destination.stream.getAudioTracks(),
    cleanup() {
      ctx.close().catch(() => {});
    },
  };
}

function localRecordingTargetsForMode({
  localRecordingMode,
  displayStream,
  bubbleCameraStream,
  recordingAudio,
  combined,
}: {
  localRecordingMode: Exclude<LocalRecordingMode, "off">;
  displayStream: MediaStream | null;
  bubbleCameraStream: MediaStream | null;
  recordingAudio: RecordingAudio;
  combined: MediaStream;
}): LocalRecordingTarget[] {
  if (localRecordingMode === "composed") {
    return [{ role: "composed", stream: combined }];
  }

  const targets: LocalRecordingTarget[] = [];
  if (displayStream) {
    const desktopTracks = [
      ...displayStream.getVideoTracks(),
      ...recordingAudio.tracks,
    ];
    targets.push({
      role: "desktop",
      stream: streamFromTracks(desktopTracks),
    });
  }
  if (bubbleCameraStream) {
    targets.push({
      role: "camera",
      stream: streamFromTracks(bubbleCameraStream.getVideoTracks()),
    });
  }
  return targets;
}

interface BrowserRecordingBackupMeta extends Omit<
  PendingBrowserRecordingUpload,
  "kind"
> {}

interface BrowserRecordingBackupChunk {
  recordingId: string;
  index: number;
  blob: Blob;
  bytes: number;
  mimeType: string;
  createdAt: string;
}

function chunkUrl(
  serverUrl: string,
  id: string,
  idx: number,
  isFinal: boolean,
  extras: Record<string, string> = {},
) {
  const params = new URLSearchParams({
    index: String(idx),
    total: String(idx + 1),
    isFinal: isFinal ? "1" : "0",
    ...extras,
  });
  return `${serverUrl.replace(/\/+$/, "")}/api/uploads/${id}/chunk?${params}`;
}

const BACKUP_DB_NAME = "clips-desktop-recording-backups";
const BACKUP_DB_VERSION = 1;
const BACKUP_META_STORE = "recordings";
const BACKUP_CHUNK_STORE = "chunks";

function backupDbAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

function openBackupDb(): Promise<IDBDatabase> {
  if (!backupDbAvailable()) {
    return Promise.reject(new Error("IndexedDB is not available"));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(BACKUP_DB_NAME, BACKUP_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BACKUP_META_STORE)) {
        db.createObjectStore(BACKUP_META_STORE, { keyPath: "recordingId" });
      }
      if (!db.objectStoreNames.contains(BACKUP_CHUNK_STORE)) {
        const chunks = db.createObjectStore(BACKUP_CHUNK_STORE, {
          keyPath: ["recordingId", "index"],
        });
        chunks.createIndex("recordingId", "recordingId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Could not open recording backups"));
  });
}

function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error ?? new Error("Recording backup transaction aborted"));
    tx.onerror = () =>
      reject(tx.error ?? new Error("Recording backup transaction failed"));
  });
}

function waitForRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Recording backup request failed"));
  });
}

async function putBrowserRecordingBackupMeta(
  meta: BrowserRecordingBackupMeta,
): Promise<void> {
  const db = await openBackupDb();
  try {
    const tx = db.transaction(BACKUP_META_STORE, "readwrite");
    tx.objectStore(BACKUP_META_STORE).put(meta);
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}

async function getBrowserRecordingBackupMeta(
  recordingId: string,
): Promise<BrowserRecordingBackupMeta | null> {
  const db = await openBackupDb();
  try {
    const tx = db.transaction(BACKUP_META_STORE, "readonly");
    const result = await waitForRequest<BrowserRecordingBackupMeta | undefined>(
      tx.objectStore(BACKUP_META_STORE).get(recordingId),
    );
    await waitForTransaction(tx);
    return result ?? null;
  } finally {
    db.close();
  }
}

async function putBrowserRecordingBackupChunk(
  chunk: BrowserRecordingBackupChunk,
): Promise<void> {
  const db = await openBackupDb();
  try {
    const tx = db.transaction(BACKUP_CHUNK_STORE, "readwrite");
    tx.objectStore(BACKUP_CHUNK_STORE).put(chunk);
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}

async function getBrowserRecordingBackupChunks(
  recordingId: string,
): Promise<BrowserRecordingBackupChunk[]> {
  const db = await openBackupDb();
  try {
    const tx = db.transaction(BACKUP_CHUNK_STORE, "readonly");
    const chunks = await waitForRequest<BrowserRecordingBackupChunk[]>(
      tx
        .objectStore(BACKUP_CHUNK_STORE)
        .index("recordingId")
        .getAll(recordingId),
    );
    await waitForTransaction(tx);
    return chunks.sort((a, b) => a.index - b.index);
  } finally {
    db.close();
  }
}

export function validateBrowserRecordingBackupChunks(
  meta: BrowserRecordingBackupMeta,
  chunks: BrowserRecordingBackupChunk[],
): BrowserRecordingBackupChunk[] {
  if (chunks.length === 0) {
    throw new Error("Local recording backup has no chunks");
  }

  if (!Number.isInteger(meta.chunkCount) || meta.chunkCount <= 0) {
    throw new Error("Local recording backup metadata has no chunk count");
  }
  const expectedCount = meta.chunkCount;
  if (chunks.length !== expectedCount) {
    throw new Error(
      `Local recording backup is incomplete: found ${chunks.length} of ${expectedCount} chunks`,
    );
  }

  const sorted = [...chunks].sort((a, b) => a.index - b.index);
  let totalBytes = 0;
  for (let i = 0; i < expectedCount; i++) {
    const chunk = sorted[i];
    if (!chunk || chunk.index !== i) {
      throw new Error(`Local recording backup is missing chunk ${i}`);
    }
    const blobBytes = chunk.blob?.size ?? 0;
    if (blobBytes <= 0) {
      throw new Error(`Local recording backup chunk ${i} is empty`);
    }
    if (chunk.bytes !== blobBytes) {
      throw new Error(
        `Local recording backup chunk ${i} byte metadata is inconsistent`,
      );
    }
    totalBytes += blobBytes;
  }

  if (meta.bytes > 0 && totalBytes !== meta.bytes) {
    throw new Error(
      `Local recording backup byte total is inconsistent: found ${totalBytes} of ${meta.bytes} bytes`,
    );
  }

  return sorted;
}

async function deleteBrowserRecordingBackup(
  recordingId: string,
): Promise<void> {
  if (!backupDbAvailable()) return;
  const db = await openBackupDb();
  try {
    const tx = db.transaction(
      [BACKUP_META_STORE, BACKUP_CHUNK_STORE],
      "readwrite",
    );
    tx.objectStore(BACKUP_META_STORE).delete(recordingId);
    const chunkIndex = tx.objectStore(BACKUP_CHUNK_STORE).index("recordingId");
    const cursorRequest = chunkIndex.openCursor(IDBKeyRange.only(recordingId));
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (!cursor) return;
      cursor.delete();
      cursor.continue();
    };
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}

export async function exportBrowserRecordingBackup(
  recordingId: string,
  folderName?: string,
): Promise<LocalBlobExportResult> {
  const meta = await getBrowserRecordingBackupMeta(recordingId);
  if (!meta) {
    throw new Error("Local recording backup not found");
  }
  const chunks = await getBrowserRecordingBackupChunks(recordingId);
  const validatedChunks = validateBrowserRecordingBackupChunks(meta, chunks);

  return exportBlobChunksToLocalRecordingFile({
    chunks: validatedChunks.map((chunk) => chunk.blob),
    role: "composed",
    mimeType: meta.mimeType || validatedChunks[0]?.mimeType || "video/webm",
    folderName,
    durationMs: meta.durationMs,
    width: meta.width,
    height: meta.height,
  });
}

export async function dismissBrowserRecordingBackup(
  recordingId: string,
): Promise<LocalBlobExportResult> {
  const safeRecordingId =
    recordingId.replace(/[^a-zA-Z0-9_-]/g, "") || `clip-${Date.now()}`;
  const exported = await exportBrowserRecordingBackup(
    recordingId,
    `Drafts/${safeRecordingId}`,
  );
  await deleteBrowserRecordingBackup(recordingId);
  return exported;
}

async function markBrowserRecordingBackupError(
  recordingId: string,
  error: string,
  incrementRetryCount = true,
): Promise<void> {
  const meta = await getBrowserRecordingBackupMeta(recordingId);
  if (!meta) return;
  await putBrowserRecordingBackupMeta({
    ...meta,
    lastAttemptAt: new Date().toISOString(),
    lastError: error,
    retryCount: incrementRetryCount ? meta.retryCount + 1 : meta.retryCount,
  });
}

const MEDIA_VERIFICATION_BACKUP_ERROR =
  "The server could not finish verifying this upload. The local copy is still saved; retry to continue.";

async function flagBrowserBackupAfterProcessing(
  recordingId: string,
  reason = MEDIA_VERIFICATION_BACKUP_ERROR,
) {
  await markBrowserRecordingBackupError(recordingId, reason, false);
  await emit("clips:pending-uploads-changed").catch(() => {});
}

async function flagNativeBackupAfterProcessing(recordingId: string) {
  await invoke("native_fullscreen_recording_mark_upload_error", {
    recordingId,
    error: MEDIA_VERIFICATION_BACKUP_ERROR,
  });
}

function scheduleBrowserBackupCleanupAfterProcessing(args: {
  serverUrl: string;
  recordingId: string;
  authToken?: string;
}): void {
  void reconcileProcessingBackup({
    waitForReady: () =>
      waitForReadyRecordingAfterFinalizeError({
        uploadUrl: chunkUrl(args.serverUrl, args.recordingId, 0, false),
        recordingId: args.recordingId,
        authToken: args.authToken,
        preferAuthenticated: true,
        timeoutMs: 12 * 60 * 1000,
      }),
    // A ready row deletes the backup only when it received every byte.
    local: async () => {
      const meta = await getBrowserRecordingBackupMeta(args.recordingId);
      return meta ? { bytes: meta.bytes, durationMs: meta.durationMs } : null;
    },
    onReady: () => deleteBrowserRecordingBackup(args.recordingId),
    onUnresolved: (reason) =>
      flagBrowserBackupAfterProcessing(args.recordingId, reason),
    onPollError: (err) => {
      console.warn(
        "[clips-recorder] background backup cleanup check failed:",
        err,
      );
    },
  }).catch((err) => {
    console.warn("[clips-recorder] background backup flag failed:", err);
  });
}

export function scheduleNativeBackupCleanupAfterProcessing(args: {
  serverUrl: string;
  recordingId: string;
  authToken?: string;
}): void {
  void reconcileProcessingBackup({
    waitForReady: () =>
      waitForReadyRecordingAfterFinalizeError({
        uploadUrl: chunkUrl(args.serverUrl, args.recordingId, 0, false),
        recordingId: args.recordingId,
        authToken: args.authToken,
        preferAuthenticated: true,
        timeoutMs: 12 * 60 * 1000,
      }),
    onReady: () =>
      invoke("native_fullscreen_recording_clear_upload", {
        recordingId: args.recordingId,
      }),
    onUnresolved: () => flagNativeBackupAfterProcessing(args.recordingId),
    onPollError: (err) => {
      console.warn("[clips-recorder] native backup cleanup check failed:", err);
    },
  }).catch((err) => {
    console.warn("[clips-recorder] native backup flag failed:", err);
  });
}

async function recoverAcceptedRecordingAfterFinalizeError({
  serverUrl,
  recordingId,
  authToken,
}: {
  serverUrl: string;
  recordingId: string;
  authToken?: string;
}): Promise<"processing" | "ready" | null> {
  const recovered = await waitForAcceptedRecordingAfterFinalizeError({
    uploadUrl: chunkUrl(serverUrl, recordingId, 0, false),
    recordingId,
    authToken,
    preferAuthenticated: true,
  });
  if (!recovered) return null;
  if (recovered.status === "processing") {
    scheduleBrowserBackupCleanupAfterProcessing({
      serverUrl,
      recordingId,
      authToken,
    });
    return "processing";
  }
  await markBrowserRecordingBackupError(
    recordingId,
    "Upload completed, but its final receipt could not be verified. The local backup was kept.",
  ).catch(() => {});
  return "ready";
}

async function recoverAcceptedNativeRecordingAfterFinalizeError({
  serverUrl,
  recordingId,
  authToken,
}: {
  serverUrl: string;
  recordingId: string;
  authToken?: string;
}): Promise<"processing" | "ready" | null> {
  const recovered = await waitForAcceptedRecordingAfterFinalizeError({
    uploadUrl: chunkUrl(serverUrl, recordingId, 0, false),
    recordingId,
    authToken,
    preferAuthenticated: true,
  });
  if (!recovered) return null;
  if (recovered.status === "processing") {
    scheduleNativeBackupCleanupAfterProcessing({
      serverUrl,
      recordingId,
      authToken,
    });
    return "processing";
  }
  await invoke("native_fullscreen_recording_clear_upload", {
    recordingId,
  }).catch((error) => {
    console.warn("[clips-recorder] native backup cleanup failed:", error);
  });
  return "ready";
}

export async function listBrowserRecordingBackups(): Promise<
  PendingBrowserRecordingUpload[]
> {
  if (!backupDbAvailable()) return [];
  const db = await openBackupDb();
  try {
    const tx = db.transaction(BACKUP_META_STORE, "readonly");
    const metas = await waitForRequest<BrowserRecordingBackupMeta[]>(
      tx.objectStore(BACKUP_META_STORE).getAll(),
    );
    await waitForTransaction(tx);
    return metas
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
      .map((meta) => ({ ...meta, kind: "browser" as const }));
  } finally {
    db.close();
  }
}

function buildRetryHeaders(mimeType: string, authToken?: string): Headers {
  const headers = new Headers({
    "Content-Type": mimeType || "application/octet-stream",
    "X-Request-Source": "clips-desktop",
  });
  const token = authToken?.trim();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

class UploadRestartRequiredError extends Error {
  constructor(
    message: string,
    readonly recoveryEnabled?: boolean,
  ) {
    super(message);
    this.name = "UploadRestartRequiredError";
  }
}

async function postBackupChunk(
  url: string,
  blob: Blob,
  authToken?: string,
  signal?: AbortSignal,
): Promise<FinalizeReceipt | null> {
  const res = await fetch(url, {
    method: "POST",
    headers: buildRetryHeaders(
      blob.type || "application/octet-stream",
      authToken,
    ),
    credentials: "include",
    body: blob,
    signal,
  });
  const body = await res.text().catch(() => "");
  const responseError = classifyUploadResponseError({
    contentType: res.headers.get("content-type"),
    body,
    status: res.status,
    stage: "chunk_upload",
  });
  if (!res.ok) {
    const details = (() => {
      try {
        return JSON.parse(responseError.responseText ?? "") as {
          restartRequired?: unknown;
          recoveryEnabled?: unknown;
        };
      } catch {
        return null;
      }
    })();
    if (details?.restartRequired === true) {
      throw new UploadRestartRequiredError(
        `The prior upload session expired (${res.status})`,
        typeof details.recoveryEnabled === "boolean"
          ? details.recoveryEnabled
          : undefined,
      );
    }
    throw Object.assign(
      new Error(
        responseError.isHtml
          ? `Chunk upload returned an HTML error response (${res.status}).`
          : responseError.errorCode === "video_storage_status_unavailable"
            ? desktopRecoveryCopy.storageStatusUnavailable
            : `Upload retry failed (${res.status}): ${responseError.responseText?.slice(0, 200) ?? ""}`,
      ),
      {
        status: responseError.status,
        failureCode: responseError.failureCode,
        failureStage: responseError.failureStage,
      },
    );
  }
  if (responseError.isHtml) {
    throw Object.assign(
      new Error(
        `Chunk upload returned an HTML error response (${res.status}).`,
      ),
      {
        status: responseError.status,
        failureCode: responseError.failureCode,
        failureStage: responseError.failureStage,
      },
    );
  }
  return parseFinalizeReceipt(body);
}

async function resetBrowserRecordingBackupUpload(
  meta: BrowserRecordingBackupMeta,
  authToken?: string,
  attemptId?: string,
  uploadGenerationId?: string,
  signal?: AbortSignal,
): Promise<{ uploadMode: UploadMode; uploadGenerationId?: string }> {
  const res = await fetch(
    `${meta.serverUrl.replace(/\/+$/, "")}/api/uploads/${meta.recordingId}/reset-chunks`,
    {
      method: "POST",
      headers: buildRetryHeaders("application/json", authToken),
      credentials: "include",
      body: JSON.stringify({
        requestStreaming: true,
        mimeType: meta.mimeType,
        ...(attemptId ? { attemptId } : {}),
        ...(uploadGenerationId ? { uploadGenerationId } : {}),
      }),
      signal,
    },
  );
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const responseError = classifyUploadResponseError({
      contentType: res.headers.get("content-type"),
      body,
      status: res.status,
      stage: "reset_chunks",
    });
    let details: Record<string, unknown> = {};
    try {
      details = JSON.parse(responseError.responseText ?? "") as Record<
        string,
        unknown
      >;
    } catch {
      // coercion-ok: preserve the HTTP failure when optional error details are malformed.
      // Reset errors remain HTTP failures when the body is not JSON.
    }
    const failureCode =
      details.failureCode === "multipart_start_failed"
        ? "multipart_start_failed"
        : responseError.isHtml
          ? "chunk_html_error"
          : "upload_failed";
    throw Object.assign(
      new Error(
        responseError.isHtml
          ? `Reset-chunks returned an HTML error response (${res.status}).`
          : typeof details.error === "string"
            ? details.error
            : `Upload retry setup failed (${res.status}): ${responseError.responseText?.slice(0, 200) ?? ""}`,
      ),
      {
        status: res.status,
        failureCode,
        failureStage: responseError.isHtml
          ? "reset_chunks"
          : details.failureStage === "multipart_start"
            ? "multipart_start"
            : "reset_chunks",
      },
    );
  }
  if (res.headers.get("content-type")?.includes("text/html")) {
    throw Object.assign(
      new Error(
        `Reset-chunks returned an HTML error response (${res.status}).`,
      ),
      {
        status: res.status,
        failureCode: "chunk_html_error",
        failureStage: "reset_chunks",
      },
    );
  }
  const body = (await res.json().catch(() => null)) as {
    uploadMode?: unknown;
    uploadGenerationId?: unknown;
  } | null;
  if (attemptId && typeof body?.uploadGenerationId !== "string") {
    throw new Error("Upload retry setup returned no upload generation");
  }
  return {
    uploadMode: body?.uploadMode === "streaming" ? "streaming" : "buffered",
    ...(typeof body?.uploadGenerationId === "string"
      ? { uploadGenerationId: body.uploadGenerationId }
      : {}),
  };
}

async function getBrowserRecordingUploadResume(
  meta: BrowserRecordingBackupMeta,
  attemptId: string,
  authToken?: string,
  onWaiting?: (delayMs: number) => void,
  signal?: AbortSignal,
): Promise<UploadResumeResponse> {
  const resumeUrl = new URL(
    `${meta.serverUrl.replace(/\/+$/, "")}/api/uploads/${meta.recordingId}/resume`,
  );
  resumeUrl.searchParams.set("attemptId", attemptId);
  const deadline = Date.now() + 5 * 60_000;
  for (;;) {
    const res = await fetch(resumeUrl, {
      method: "GET",
      headers: buildRetryHeaders("application/json", authToken),
      credentials: "include",
      signal,
    });
    let body: string;
    try {
      body = await res.text();
    } catch {
      throw new Error("Upload resume check response could not be read");
    }
    let parsed: UploadResumeResponse;
    try {
      parsed = JSON.parse(body) as UploadResumeResponse;
    } catch {
      throw new Error("Upload resume check returned an unreadable response");
    }
    if (!res.ok) {
      const delayMs = retryConflictDelay(parsed);
      if (delayMs !== null && Date.now() + delayMs <= deadline) {
        onWaiting?.(delayMs);
        await abortableWait(delayMs, signal);
        continue;
      }
      if (!parsed.resumable && parsed.reason === "retry_already_active") {
        throw new Error(
          "Another upload retry is still active. Wait a moment and try again.",
        );
      }
      if (
        !parsed.resumable &&
        parsed.reason === "retry_claim_liveness_unavailable"
      ) {
        throw new Error(
          "Clips could not verify whether another retry is active. Your local clip is safe; try again.",
        );
      }
      throw new Error(`Upload resume check failed (${res.status})`);
    }
    if (parsed.resumable && parsed.attemptId !== attemptId) {
      throw new Error("Upload resume check returned a mismatched retry token");
    }
    return parsed;
  }
}

async function replayBrowserBackupToResumableSession(
  meta: BrowserRecordingBackupMeta,
  chunks: BrowserRecordingBackupChunk[],
  authToken?: string,
  attemptId?: string,
  uploadGenerationId?: string,
  resumeFrom: { bytesReceived: number; nextChunkIndex: number } = {
    bytesReceived: 0,
    nextChunkIndex: 0,
  },
  signal?: AbortSignal,
): Promise<FinalizeReceipt | null> {
  const recording = new Blob(
    chunks.map((chunk) => chunk.blob),
    {
      type: meta.mimeType,
    },
  );
  if (recording.size <= 0) {
    throw new Error("Local recording backup is empty");
  }

  const replayPlan = buildStreamingReplayPlan({
    localBytes: recording.size,
    chunkBytes: STREAM_CHUNK_BYTES,
    ...resumeFrom,
  });
  const totalPosts = Math.floor(recording.size / STREAM_CHUNK_BYTES) + 1;

  for (const request of replayPlan.filter((item) => !item.final)) {
    const body = recording.slice(request.start, request.end, meta.mimeType);
    await postBackupChunk(
      chunkUrl(meta.serverUrl, meta.recordingId, request.index, false, {
        total: String(totalPosts),
        mimeType: meta.mimeType,
        ...(attemptId ? { attemptId } : {}),
        ...(uploadGenerationId ? { uploadGenerationId } : {}),
      }),
      body,
      authToken,
      signal,
    );
  }

  const finalRequest = replayPlan[replayPlan.length - 1]!;
  const finalBody = recording.slice(
    finalRequest.start,
    finalRequest.end,
    meta.mimeType,
  );
  return postBackupChunk(
    chunkUrl(meta.serverUrl, meta.recordingId, finalRequest.index, true, {
      total: String(totalPosts),
      mimeType: meta.mimeType,
      durationMs: String(Math.round(meta.durationMs || 0)),
      ...(meta.width ? { width: String(meta.width) } : {}),
      ...(meta.height ? { height: String(meta.height) } : {}),
      hasAudio: meta.hasAudio ? "1" : "0",
      hasCamera: meta.hasCamera ? "1" : "0",
      ...(attemptId ? { attemptId } : {}),
      ...(uploadGenerationId ? { uploadGenerationId } : {}),
    }),
    finalBody,
    authToken,
    signal,
  );
}

/** The status of a recording on the server, or null when it does not exist. */
async function fetchServerRecordingStatus(
  serverUrl: string,
  recordingId: string,
  authToken?: string,
): Promise<string | null> {
  const res = await fetch(
    `${serverUrl.replace(/\/+$/, "")}/api/uploads/${encodeURIComponent(recordingId)}/status`,
    {
      headers: buildRetryHeaders("application/json", authToken),
      credentials: "include",
    },
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Could not check the earlier upload (${res.status}).`);
  }
  const body = (await res.json()) as { recording?: { status?: unknown } };
  if (typeof body.recording?.status !== "string") {
    throw new Error("The earlier upload's status is unreadable.");
  }
  return body.recording.status;
}

/**
 * Hand a recording saved to Movies/Clips before storage existed to the
 * pending-upload path: create its server row and copy the file, one slice at
 * a time, into the backup store, so `retryBrowserRecordingBackup` and the
 * recovery list upload it. The file on disk is never modified or removed.
 *
 * The handoff is safe to repeat after a crash: the list entry carries the
 * row's id (`stagedRecordingId`) from before the row exists, so a restart
 * reuses a copy that was already staged, restages one that was cut off into
 * the same row, and resolves null when that recording already uploaded. If
 * staging fails, the partial copy and the row are cleaned up.
 */
export async function queueRecordFirstUpload(input: {
  serverUrl: string;
  authToken?: string;
  /** The account the file belongs to; the server refuses any other. */
  ownerEmail: string;
  file: RecordFirstFile;
}): Promise<PendingBrowserRecordingUpload | null> {
  const resumed = input.file.stagedRecordingId;
  const recordingId = resumed ?? crypto.randomUUID();
  if (resumed) {
    const staged = await getBrowserRecordingBackupMeta(resumed);
    if (staged) return { ...staged, kind: "browser" };
  }
  const { open, SeekMode, stat } = await import("@tauri-apps/plugin-fs");
  let handle: Awaited<ReturnType<typeof open>>;
  try {
    handle = await open(input.file.path, { read: true });
  } catch (err) {
    throw await classifyRecordFirstOpenFailure(input.file.path, err, stat);
  }
  try {
    const { size } = await handle.stat();
    if (size === 0) {
      throw new Error(`${input.file.fileName} is empty`);
    }
    const existing = resumed
      ? await fetchServerRecordingStatus(
          input.serverUrl,
          recordingId,
          input.authToken,
        )
      : null;
    // Uploaded from its staged copy before the crash: nothing left to hand off.
    if (existing === "ready" || existing === "processing") return null;
    if (existing !== null && existing !== "uploading") {
      // A failed earlier attempt (its create was cut off, then aborted) is
      // removed, so the next try starts a new row instead of reusing it.
      await trashRecording(input.serverUrl, recordingId, input.authToken);
      throw new RecordFirstHandoffResetError(
        "The earlier upload of this file stopped. Upload now starts it again.",
      );
    }
    if (existing === null) {
      const sourceHeadSha256 = await recordFirstSourceHeadSha256({
        size,
        read: (buffer) => handle.read(buffer),
      });
      await handle.seek(0, SeekMode.Start);
      try {
        await createServerRecording(
          input.serverUrl,
          input.file.hasCamera,
          input.file.hasAudio,
          undefined,
          {
            id: recordingId,
            authToken: input.authToken,
            mimeType: input.file.mimeType,
            requestStreaming: true,
            expectedOwnerEmail: input.ownerEmail,
            sourceHeadSha256,
          },
        );
      } catch (err) {
        // This account already has the file as a clip, uploaded some other way.
        if (err instanceof SourceAlreadyUploadedError) return null;
        throw err;
      }
    }
    try {
      // A cut-off earlier staging may have left chunks without metadata.
      if (resumed) await deleteBrowserRecordingBackup(recordingId);
      const meta = await stageRecordFirstFile({
        recordingId,
        serverUrl: input.serverUrl,
        file: input.file,
        read: (buffer) => handle.read(buffer),
        putChunk: putBrowserRecordingBackupChunk,
        chunkBytes: STREAM_CHUNK_BYTES,
      });
      if (meta.bytes !== size) {
        throw new Error(
          `${input.file.fileName} changed while it was being queued (${meta.bytes} of ${size} bytes).`,
        );
      }
      await putBrowserRecordingBackupMeta(meta);
      return { ...meta, kind: "browser" };
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      await deleteBrowserRecordingBackup(recordingId).catch((cleanupErr) => {
        console.warn(
          "[clips-recorder] removing a partly staged copy failed:",
          cleanupErr,
        );
      });
      await abortRecordingUpload(
        input.serverUrl,
        recordingId,
        `Could not queue the saved recording: ${reason}`,
        "upload_aborted",
        undefined,
        undefined,
        input.authToken,
      );
      await trashRecording(input.serverUrl, recordingId, input.authToken);
      throw new RecordFirstHandoffResetError(
        err instanceof Error ? err.message : String(err),
      );
    }
  } finally {
    await handle.close().catch((err) => {
      console.warn("[clips-recorder] closing the saved recording failed:", err);
    });
  }
}

export async function retryBrowserRecordingBackup(input: {
  recordingId: string;
  serverUrl?: string;
  authToken?: string;
  signal?: AbortSignal;
  onRecoveryDecision?: (decision: {
    action: "wait" | "resume" | "restart" | "reconcile";
    progress: number;
  }) => void;
}): Promise<{ recordingId: string; viewUrl: string }> {
  let meta = await getBrowserRecordingBackupMeta(input.recordingId);
  if (!meta) {
    throw new Error("Local recording backup not found");
  }
  const serverUrl = input.serverUrl?.trim().replace(/\/+$/, "");
  if (serverUrl) {
    meta = { ...meta, serverUrl };
  }
  const chunks = await getBrowserRecordingBackupChunks(input.recordingId);
  const validatedChunks = validateBrowserRecordingBackupChunks(meta, chunks);
  let activeAttemptId: string | undefined =
    meta.uploadAttemptId || crypto.randomUUID();
  let activeUploadGenerationId: string | undefined;

  try {
    await putBrowserRecordingBackupMeta({
      ...meta,
      uploadAttemptId: activeAttemptId,
      lastAttemptAt: new Date().toISOString(),
      lastError: null,
    });
    const recordingBytes = validatedChunks.reduce(
      (total, chunk) => total + chunk.blob.size,
      0,
    );
    const resumeResponse = await getBrowserRecordingUploadResume(
      meta,
      activeAttemptId,
      input.authToken,
      () => input.onRecoveryDecision?.({ action: "wait", progress: 0 }),
      input.signal,
    );
    const recoveryPlan = planStreamingRecovery({
      response: resumeResponse,
      localBytes: recordingBytes,
      chunkBytes: STREAM_CHUNK_BYTES,
    });
    activeAttemptId = retryAttemptIdAfterResumeResponse(
      activeAttemptId,
      resumeResponse,
    );
    activeUploadGenerationId = activeAttemptId
      ? resumeResponse.uploadGenerationId
      : undefined;
    if (recoveryPlan.action === "reconcile") {
      input.onRecoveryDecision?.({ action: "reconcile", progress: 1 });
      if (
        await recoverAcceptedRecordingAfterFinalizeError({
          serverUrl: meta.serverUrl,
          recordingId: meta.recordingId,
          authToken: input.authToken,
        })
      ) {
        return {
          recordingId: meta.recordingId,
          viewUrl: `/r/${meta.recordingId}`,
        };
      }
      throw new Error(
        `Upload is ${recoveryPlan.status}, but its accepted media could not be verified`,
      );
    }

    let uploadMode: UploadMode = "streaming";
    let resumeFrom = { bytesReceived: 0, nextChunkIndex: 0 };
    if (recoveryPlan.action === "resume") {
      resumeFrom = recoveryPlan;
      input.onRecoveryDecision?.({
        action: "resume",
        progress: recoveryPlan.progress,
      });
      console.info("[clips-recorder] resuming saved upload", {
        recordingId: meta.recordingId,
        localBytes: recordingBytes,
        serverAcknowledgedBytes: recoveryPlan.bytesReceived,
        nextChunkIndex: recoveryPlan.nextChunkIndex,
        progress: recoveryPlan.progress,
      });
    } else {
      input.onRecoveryDecision?.({ action: "restart", progress: 0 });
      console.info("[clips-recorder] restarting saved upload", {
        recordingId: meta.recordingId,
        localBytes: recordingBytes,
        reason: recoveryPlan.reason,
      });
      const reset = await resetBrowserRecordingBackupUpload(
        meta,
        input.authToken,
        activeAttemptId,
        activeUploadGenerationId,
        input.signal,
      );
      uploadMode = reset.uploadMode;
      activeUploadGenerationId = reset.uploadGenerationId;
    }

    if (uploadMode === "streaming") {
      let receipt: FinalizeReceipt | null = null;
      try {
        receipt = await replayBrowserBackupToResumableSession(
          meta,
          validatedChunks,
          input.authToken,
          activeAttemptId,
          activeUploadGenerationId,
          resumeFrom,
          input.signal,
        );
      } catch (err) {
        if (err instanceof UploadRestartRequiredError) {
          activeAttemptId = retryAttemptIdAfterRestartSignal(
            activeAttemptId,
            err.recoveryEnabled,
          );
          input.onRecoveryDecision?.({ action: "restart", progress: 0 });
          console.info("[clips-recorder] restarting expired upload session", {
            recordingId: meta.recordingId,
            localBytes: recordingBytes,
          });
          const reset = await resetBrowserRecordingBackupUpload(
            meta,
            input.authToken,
            activeAttemptId,
            activeUploadGenerationId,
            input.signal,
          );
          uploadMode = reset.uploadMode;
          activeUploadGenerationId = reset.uploadGenerationId;
          if (uploadMode === "streaming") {
            receipt = await replayBrowserBackupToResumableSession(
              meta,
              validatedChunks,
              input.authToken,
              activeAttemptId,
              activeUploadGenerationId,
              undefined,
              input.signal,
            );
          }
        } else if (
          await recoverAcceptedRecordingAfterFinalizeError({
            serverUrl: meta.serverUrl,
            recordingId: meta.recordingId,
            authToken: input.authToken,
          })
        ) {
          return {
            recordingId: meta.recordingId,
            viewUrl: `/r/${meta.recordingId}`,
          };
        } else {
          throw err;
        }
      }
      if (uploadMode === "streaming") {
        const receiptStatus = verifyFinalizeReceipt(receipt, meta);
        if (receiptStatus === "processing") {
          scheduleBrowserBackupCleanupAfterProcessing({
            serverUrl: meta.serverUrl,
            recordingId: meta.recordingId,
            authToken: input.authToken,
          });
          return {
            recordingId: meta.recordingId,
            viewUrl: `/r/${meta.recordingId}`,
          };
        }
        await deleteBrowserRecordingBackup(meta.recordingId);
        return {
          recordingId: meta.recordingId,
          viewUrl: `/r/${meta.recordingId}`,
        };
      }
    }

    const totalPosts = validatedChunks.length + 1;
    for (const chunk of validatedChunks) {
      await postBackupChunk(
        chunkUrl(meta.serverUrl, meta.recordingId, chunk.index, false, {
          total: String(totalPosts),
          mimeType: meta.mimeType,
          ...(activeAttemptId ? { attemptId: activeAttemptId } : {}),
          ...(activeUploadGenerationId
            ? { uploadGenerationId: activeUploadGenerationId }
            : {}),
        }),
        chunk.blob,
        input.authToken,
        input.signal,
      );
    }

    const finalChunkUrl = chunkUrl(
      meta.serverUrl,
      meta.recordingId,
      validatedChunks.length,
      true,
      {
        total: String(totalPosts),
        mimeType: meta.mimeType,
        durationMs: String(Math.round(meta.durationMs || 0)),
        ...(meta.width ? { width: String(meta.width) } : {}),
        ...(meta.height ? { height: String(meta.height) } : {}),
        hasAudio: meta.hasAudio ? "1" : "0",
        hasCamera: meta.hasCamera ? "1" : "0",
        ...(activeAttemptId ? { attemptId: activeAttemptId } : {}),
        ...(activeUploadGenerationId
          ? { uploadGenerationId: activeUploadGenerationId }
          : {}),
      },
    );
    try {
      const receipt = await postBackupChunk(
        finalChunkUrl,
        new Blob([], { type: meta.mimeType }),
        input.authToken,
        input.signal,
      );
      const receiptStatus = verifyFinalizeReceipt(receipt, meta);
      if (receiptStatus === "processing") {
        scheduleBrowserBackupCleanupAfterProcessing({
          serverUrl: meta.serverUrl,
          recordingId: meta.recordingId,
          authToken: input.authToken,
        });
        return {
          recordingId: meta.recordingId,
          viewUrl: `/r/${meta.recordingId}`,
        };
      }
    } catch (err) {
      if (
        await recoverAcceptedRecordingAfterFinalizeError({
          serverUrl: meta.serverUrl,
          recordingId: meta.recordingId,
          authToken: input.authToken,
        })
      ) {
        return {
          recordingId: meta.recordingId,
          viewUrl: `/r/${meta.recordingId}`,
        };
      }
      throw err;
    }

    await deleteBrowserRecordingBackup(meta.recordingId);
    return { recordingId: meta.recordingId, viewUrl: `/r/${meta.recordingId}` };
  } catch (err) {
    if (
      input.signal?.aborted ||
      (err instanceof DOMException && err.name === "AbortError")
    ) {
      throw err;
    }
    const message = err instanceof Error ? err.message : String(err);
    if (
      await recoverAcceptedRecordingAfterFinalizeError({
        serverUrl: meta.serverUrl,
        recordingId: meta.recordingId,
        authToken: input.authToken,
      })
    ) {
      return {
        recordingId: meta.recordingId,
        viewUrl: `/r/${meta.recordingId}`,
      };
    }
    await markBrowserRecordingBackupError(meta.recordingId, message).catch(
      () => {},
    );
    await interruptRecordingUpload(
      meta.serverUrl,
      meta.recordingId,
      message,
      input.authToken,
      activeAttemptId,
      activeUploadGenerationId,
      uploadFailureDiagnostics(err),
    );
    throw err;
  }
}

/** create-recording found this account's clip of the file and made no row. */
class SourceAlreadyUploadedError extends Error {
  constructor(recordingId: string) {
    super(`This file is already uploaded as ${recordingId}.`);
    this.name = "SourceAlreadyUploadedError";
  }
}

async function createServerRecording(
  serverUrl: string,
  hasCamera: boolean,
  hasAudio: boolean,
  titleContext?: CaptureTitleResult,
  options?: NativeRecordingRequestOptions & {
    authToken?: string | undefined;
    signal?: AbortSignal;
    /** Only a start the user is watching may pop the storage banner open. */
    announceStorageSetup?: boolean;
    trashIfCancelled?: boolean;
  },
) {
  const url = `${serverUrl.replace(/\/+$/, "")}/_agent-native/actions/create-recording`;
  const recordingId = options?.id ?? crypto.randomUUID();
  let cancellationRequested = false;
  const abortCreatedRecording = (reason: string, failureCode: string) =>
    abortRecordingUpload(
      serverUrl,
      recordingId,
      reason,
      failureCode,
      undefined,
      undefined,
      options?.authToken,
    );
  const cancelCreatedRecording = () => {
    cancellationRequested = true;
    void abortCreatedRecording(
      "Recording cancelled during startup",
      "user_cancelled",
    );
  };
  throwIfRecordingStartAborted(options?.signal);
  console.log("[clips-recorder] POST", url, {
    hasCamera,
    hasAudio,
    title: titleContext?.title,
    requestStreaming: options?.requestStreaming ?? false,
  });
  const createPromise = (async () => {
    try {
      let res: Response;
      try {
        res = await fetch(url, {
          method: "POST",
          headers: buildCreateRecordingRequestHeaders(options?.authToken),
          credentials: "include",
          signal: options?.trashIfCancelled ? undefined : options?.signal,
          body: JSON.stringify(
            buildCreateRecordingRequestBody(hasCamera, hasAudio, titleContext, {
              ...options,
              id: recordingId,
            }),
          ),
        });
      } catch (err) {
        console.error("[clips-recorder] fetch failed:", url, err);
        throw new Error(RECORDING_SERVER_UNAVAILABLE);
      }
      if (!res.ok) {
        const body = await res.text();
        console.error("[clips-recorder] bad response:", url, res.status, body);
        // Checked before the status mapping: the hosted-storage denial is a 403.
        if (isStorageSetupDenial(body)) {
          if (options?.announceStorageSetup) notifyStorageSetupRequired();
          throw new Error(body.slice(0, 200));
        }
        if (res.status === 401 || res.status === 403) {
          throw new Error(RECORDING_SESSION_EXPIRED);
        }
        if (res.status >= 500) {
          throw new Error(RECORDING_SERVER_UNAVAILABLE);
        }
        throw new Error(
          `create-recording ${res.status}: ${body.slice(0, 200)}`,
        );
      }
      const data = (await res.json()) as {
        result?: {
          id: string;
          uploadMode?: string;
          maxClipDurationMs?: number | null;
          storageMode?: string;
          existingRecording?: boolean;
        };
        id?: string;
        uploadMode?: string;
        maxClipDurationMs?: number | null;
        storageMode?: string;
        existingRecording?: boolean;
      };
      const result = data.result ?? data;
      if (!result.id) {
        throw new Error("create-recording did not return an id");
      }
      // Only a create that sent a file fingerprint gets this answer.
      if (result.existingRecording === true) {
        throw new SourceAlreadyUploadedError(result.id);
      }
      const uploadMode: UploadMode =
        result.uploadMode === "streaming" ? "streaming" : "buffered";
      setTakeClipLimitMs(result.maxClipDurationMs);
      return {
        id: result.id,
        uploadMode,
        ownStorage: result.storageMode === "own",
      };
    } catch (err) {
      // Nothing was created, so there is nothing to abort.
      if (err instanceof SourceAlreadyUploadedError) throw err;
      await abortCreatedRecording(
        cancellationRequested
          ? "Recording cancelled during startup"
          : "Recording creation failed before the server returned its ID",
        cancellationRequested ? "user_cancelled" : "upload_failed",
      );
      throw err;
    }
  })();
  return guardRecordingStart(createPromise, {
    signal: options?.signal,
    timeoutMs: null,
    onCancel: cancelCreatedRecording,
    onLateResolve: () => {
      void (options?.trashIfCancelled
        ? cleanupCancelledRemoteRecording(
            serverUrl,
            recordingId,
            options.authToken,
          )
        : abortCreatedRecording(
            "Recording cancelled during startup",
            "user_cancelled",
          ));
    },
  });
}

export async function createPrivateAgentRewindRecording(
  serverUrl: string,
  hasAudio: boolean,
  startedAt: string,
  authToken?: string,
  signal?: AbortSignal,
): Promise<{ id: string; uploadMode: UploadMode }> {
  return createServerRecording(
    serverUrl,
    false,
    hasAudio,
    {
      title: `Rewind · ${new Date(startedAt).toLocaleString()}`,
      titleSource: "context",
      sourceAppName: "Clips Rewind",
      sourceWindowTitle: null,
    },
    {
      mimeType: NATIVE_FULLSCREEN_MIME_TYPE,
      requestStreaming: true,
      streamingUploadClient: "desktop-native",
      visibility: "private",
      authToken,
      signal,
    },
  );
}

interface ActiveWindowContext {
  appName?: string | null;
  windowTitle?: string | null;
  bundleId?: string | null;
  source?: string;
}

async function captureTitleForRecording(params: {
  mode: CaptureMode;
  source?: CaptureSource;
}): Promise<CaptureTitleResult> {
  const context = await invoke<ActiveWindowContext>(
    "active_window_context",
  ).catch(() => null);
  return buildCaptureTitle({
    appName: context?.appName,
    windowTitle: context?.windowTitle,
    displaySurface: params.source === "window" ? "window" : "monitor",
    mode: params.mode,
  });
}

const COUNTDOWN_EVENT_TIMEOUT_MS = 5000;
const COUNTDOWN_PRESENTED_TIMEOUT_MS = 5000;
const COUNTDOWN_SHOW_TIMEOUT_MS = 10_000;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function abortableWait(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) return wait(ms);
  if (signal.aborted)
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

interface NativeFullscreenUploadResult {
  recordingId: string;
  durationMs: number;
  width?: number;
  height?: number;
  verificationPending?: boolean;
}

interface NativeFullscreenSaveResult {
  recordingId: string;
  folderPath: string;
  file: LocalExportedFile;
}

async function saveRecordingTranscript(
  serverUrl: string,
  recordingId: string,
  transcript: CapturedTranscript,
  authToken?: string,
): Promise<boolean> {
  const text = transcript.text.trim();
  if (!text) return false;

  const url = `${serverUrl.replace(/\/+$/, "")}/_agent-native/actions/save-browser-transcript`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: buildRetryHeaders("application/json", authToken),
      credentials: "include",
      body: JSON.stringify({
        recordingId,
        fullText: text,
        segments: transcript.segments,
        source: transcript.source ?? "whisper",
        ...(transcript.failureReason
          ? { failureReason: transcript.failureReason }
          : {}),
      }),
      signal: AbortSignal.timeout(TRANSCRIPT_SAVE_TIMEOUT_MS),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.warn(
        "[clips-recorder] save transcript failed:",
        res.status,
        body.slice(0, 200),
      );
      return false;
    }
    console.log("[clips-recorder] native transcript saved", {
      recordingId,
      source: transcript.source ?? "whisper",
      chars: text.length,
      segments: transcript.segments.length,
    });
    return true;
  } catch (err) {
    console.warn("[clips-recorder] save transcript failed:", err);
    return false;
  }
}

async function saveRecordingTranscriptFailure(
  serverUrl: string,
  recordingId: string,
  failureReason: string,
  authToken?: string,
): Promise<boolean> {
  const reason = failureReason.trim();
  if (!reason) return false;

  const url = `${serverUrl.replace(/\/+$/, "")}/_agent-native/actions/save-browser-transcript`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: buildRetryHeaders("application/json", authToken),
      credentials: "include",
      body: JSON.stringify({
        recordingId,
        fullText: "",
        source: "whisper",
        failureReason: reason,
      }),
      signal: AbortSignal.timeout(TRANSCRIPT_SAVE_TIMEOUT_MS),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.warn(
        "[clips-recorder] save native transcript failure failed:",
        res.status,
        body.slice(0, 200),
      );
      return false;
    }
    return true;
  } catch (err) {
    console.warn(
      "[clips-recorder] save native transcript failure failed:",
      err,
    );
    return false;
  }
}

let inFlightChunks = 0;
function incChunkBusy(): void {
  inFlightChunks += 1;
  (window as unknown as { clipsChunkBusy?: boolean }).clipsChunkBusy = true;
}
function decChunkBusy(): void {
  inFlightChunks = Math.max(0, inFlightChunks - 1);
  if (inFlightChunks === 0) {
    (window as unknown as { clipsChunkBusy?: boolean }).clipsChunkBusy = false;
  }
}

const CHUNK_UPLOAD_MAX_ATTEMPTS = 3;
const CHUNK_UPLOAD_RETRY_BASE_MS = 250;
const CHUNK_UPLOAD_TIMEOUT_MS = 60_000;
const FINALIZE_UPLOAD_TIMEOUT_MS = 180_000;

function isRetriableChunkStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

async function uploadChunk(url: string, blob: Blob): Promise<void> {
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= CHUNK_UPLOAD_MAX_ATTEMPTS; attempt++) {
    incChunkBusy();
    let res: Response | null = null;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": blob.type || "application/octet-stream" },
        credentials: "include",
        body: blob,
        signal: AbortSignal.timeout(CHUNK_UPLOAD_TIMEOUT_MS),
      });
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    } finally {
      decChunkBusy();
    }

    if (res) {
      if (res.ok) {
        let htmlResponse =
          res.headers.get("content-type")?.includes("text/html") === true;
        try {
          const body = await res.text();
          htmlResponse ||= /^\s*(?:<!doctype html|<html\b)/i.test(body);
        } catch {
          // ignore — body drain is best-effort
        }
        if (htmlResponse) {
          throw Object.assign(
            new Error(
              `Chunk upload returned an HTML error response (${res.status}).`,
            ),
            {
              status: res.status,
              failureCode: "chunk_html_error",
              failureStage: "chunk_upload",
            },
          );
        }
        console.log(
          "[clips-recorder] chunk ok:",
          res.status,
          blob.size,
          "bytes",
        );
        return;
      }
      const body = await res.text().catch(() => "");
      const htmlResponse =
        res.headers.get("content-type")?.includes("text/html") === true ||
        /^\s*(?:<!doctype html|<html\b)/i.test(body);
      lastError = Object.assign(
        new Error(
          htmlResponse
            ? `Chunk upload returned an HTML error response (${res.status}).`
            : `chunk ${res.status}: ${body.slice(0, 200)}`,
        ),
        {
          status: res.status,
          failureCode: htmlResponse ? "chunk_html_error" : "upload_failed",
          ...(htmlResponse ? { failureStage: "chunk_upload" } : {}),
        },
      );
      if (!isRetriableChunkStatus(res.status)) {
        console.error(
          "[clips-recorder] chunk failed:",
          res.status,
          htmlResponse ? "HTML error response" : body.slice(0, 200),
        );
        throw lastError;
      }
      console.warn(
        "[clips-recorder] chunk retriable failure:",
        res.status,
        `attempt ${attempt}/${CHUNK_UPLOAD_MAX_ATTEMPTS}`,
      );
    } else {
      console.warn(
        "[clips-recorder] chunk network error:",
        lastError?.message,
        `attempt ${attempt}/${CHUNK_UPLOAD_MAX_ATTEMPTS}`,
      );
    }

    if (attempt < CHUNK_UPLOAD_MAX_ATTEMPTS) {
      await wait(CHUNK_UPLOAD_RETRY_BASE_MS * 2 ** (attempt - 1));
    }
  }
  throw lastError ?? new Error("chunk upload failed");
}

async function abortRecordingUpload(
  serverUrl: string,
  recordingId: string,
  reason: string,
  failureCode = "upload_failed",
  failureStage?: string,
  httpStatus?: number,
  authToken?: string,
): Promise<void> {
  const url = `${serverUrl.replace(/\/+$/, "")}/api/uploads/${recordingId}/abort`;
  for (let attempt = 1; attempt <= CHUNK_UPLOAD_MAX_ATTEMPTS; attempt += 1) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: buildRetryHeaders("application/json", authToken),
        credentials: "include",
        body: JSON.stringify({ reason, failureCode, failureStage, httpStatus }),
      });
      const responseText = await res.text();
      if (res.ok) return;
      if (
        (res.status !== 404 && res.status < 500) ||
        attempt === CHUNK_UPLOAD_MAX_ATTEMPTS
      ) {
        console.warn(
          "[clips-recorder] abort upload failed:",
          res.status,
          responseText,
        );
        return;
      }
    } catch (err) {
      if (attempt === CHUNK_UPLOAD_MAX_ATTEMPTS) {
        console.warn("[clips-recorder] abort upload failed:", err);
        return;
      }
    }
    await wait(CHUNK_UPLOAD_RETRY_BASE_MS * 2 ** (attempt - 1));
  }
}

function uploadFailureDiagnostics(error: unknown) {
  const details =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : {};
  return {
    failureCode:
      details.failureCode === "chunk_html_error" ||
      details.failureCode === "multipart_start_failed"
        ? details.failureCode
        : "upload_failed",
    ...(details.failureStage === "chunk_upload" ||
    details.failureStage === "reset_chunks" ||
    details.failureStage === "multipart_start"
      ? { failureStage: details.failureStage }
      : {}),
    ...(typeof details.status === "number" && Number.isInteger(details.status)
      ? { httpStatus: details.status }
      : {}),
  };
}

async function interruptRecordingUpload(
  serverUrl: string,
  recordingId: string,
  detail: string,
  authToken?: string,
  attemptId?: string,
  uploadGenerationId?: string,
  diagnostics?: ReturnType<typeof uploadFailureDiagnostics>,
): Promise<void> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= CHUNK_UPLOAD_MAX_ATTEMPTS; attempt += 1) {
    try {
      const res = await fetch(
        `${serverUrl.replace(/\/+$/, "")}/api/uploads/${recordingId}/interrupt`,
        {
          method: "POST",
          headers: buildRetryHeaders("application/json", authToken),
          credentials: "include",
          body: JSON.stringify({
            detail,
            ...(diagnostics?.failureCode === "chunk_html_error"
              ? diagnostics
              : {}),
            ...(attemptId ? { attemptId } : {}),
            ...(uploadGenerationId ? { uploadGenerationId } : {}),
          }),
        },
      );
      if (res.ok) {
        console.info("[clips-recorder] upload interruption recorded", {
          recordingId,
          attempt,
        });
        return;
      }
      lastError = new Error(`Upload interruption failed (${res.status}).`);
      if (!isRetriableChunkStatus(res.status)) break;
    } catch (err) {
      lastError = err;
    }
    if (attempt < CHUNK_UPLOAD_MAX_ATTEMPTS) {
      await wait(CHUNK_UPLOAD_RETRY_BASE_MS * 2 ** (attempt - 1));
    }
  }
  console.warn(
    "[clips-recorder] upload interruption could not be recorded:",
    lastError,
  );
}

async function trashRecording(
  serverUrl: string,
  recordingId: string,
  authToken?: string,
): Promise<boolean> {
  try {
    const res = await fetch(
      `${serverUrl.replace(/\/+$/, "")}/_agent-native/actions/trash-recording`,
      {
        method: "POST",
        headers: buildRetryHeaders("application/json", authToken),
        credentials: "include",
        body: JSON.stringify({ id: recordingId }),
      },
    );
    if (!res.ok) {
      console.warn(
        "[clips-recorder] trash recording failed:",
        res.status,
        await res.text().catch(() => ""),
      );
    }
    return res.ok;
  } catch (err) {
    console.warn("[clips-recorder] trash recording failed:", err);
    return false;
  }
}

async function cleanupCancelledRemoteRecording(
  serverUrl: string,
  recordingId: string,
  authToken?: string,
): Promise<boolean> {
  await abortRecordingUpload(
    serverUrl,
    recordingId,
    "Recording cancelled by user",
    "user_cancelled",
    undefined,
    undefined,
    authToken,
  );
  return trashRecording(serverUrl, recordingId, authToken);
}

class CountdownCancelledError extends Error {
  constructor() {
    super("Recording cancelled during countdown");
    this.name = "AbortError";
  }
}

class RegionSelectionCancelledError extends Error {
  constructor() {
    super("Recording region selection cancelled");
    this.name = "AbortError";
  }
}

function isCountdownCancelledError(err: unknown) {
  return (
    err instanceof Error &&
    err.name === "AbortError" &&
    /countdown/i.test(err.message)
  );
}

function normalizeRegionCaptureRect(value: unknown): RegionCaptureRect | null {
  if (!value || typeof value !== "object") return null;
  const rect = value as Partial<RegionCaptureRect>;
  const x = Number(rect.x);
  const y = Number(rect.y);
  const width = Number(rect.width);
  const height = Number(rect.height);
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  return { x, y, width, height };
}

function waitForRegionSelection(): {
  promise: Promise<RegionCaptureRect>;
  cleanup: () => void;
} {
  let settled = false;
  const unlistens: UnlistenFn[] = [];

  const cleanup = () => {
    settled = true;
    for (const unlisten of unlistens.splice(0)) {
      try {
        unlisten();
      } catch {
        // ignore
      }
    }
  };

  const promise = new Promise<RegionCaptureRect>((resolve, reject) => {
    const finish = (result: RegionCaptureRect | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (result) resolve(result);
      else reject(new RegionSelectionCancelledError());
    };

    const track = (listener: Promise<UnlistenFn>) => {
      listener
        .then((unlisten) => {
          if (settled) {
            try {
              unlisten();
            } catch {
              // ignore
            }
            return;
          }
          unlistens.push(unlisten);
        })
        .catch((err) => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(err);
        });
    };

    track(
      listen<unknown>("clips:region-capture-selected", (event) => {
        const rect = normalizeRegionCaptureRect(event.payload);
        if (!rect) {
          finish(null);
          return;
        }
        finish(rect);
      }),
    );
    track(
      listen("clips:region-capture-cancelled", () => {
        finish(null);
      }),
    );
  });

  return { promise, cleanup };
}

async function selectRegionForRecording(): Promise<RegionCaptureRect> {
  const selection = waitForRegionSelection();
  try {
    await invoke("show_region_capture_selector");
    return await selection.promise;
  } catch (err) {
    selection.cleanup();
    throw err;
  }
}

class MonitorPickerCancelledError extends Error {
  constructor() {
    super("Full-screen monitor selection cancelled");
    this.name = "AbortError";
  }
}

const MONITOR_PICKER_SELECTION_TIMEOUT_MS = 5 * 60_000;

export function deferCaptureUntilDisplaySelection<T>(
  displaySelection: Promise<unknown> | null,
  acquire: () => Promise<T>,
): Promise<T> {
  return displaySelection ? displaySelection.then(acquire) : acquire();
}

export interface MonitorPickerSelectionWaiter {
  promise: Promise<number | null>;
  listenersReady: Promise<void>;
  cleanup: () => void;
}

export function waitForMonitorPickerSelection(
  register: typeof listen = listen,
): MonitorPickerSelectionWaiter {
  let settled = false;
  const unlistens: UnlistenFn[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let resolveSelection!: (displayId: number | null) => void;
  let rejectSelection!: (error: unknown) => void;

  const cleanup = () => {
    settled = true;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    for (const unlisten of unlistens.splice(0)) {
      try {
        unlisten();
      } catch {
        // ignore
      }
    }
  };

  const promise = new Promise<number | null>((resolve, reject) => {
    resolveSelection = resolve;
    rejectSelection = reject;
  });
  void promise.catch(() => {});

  const finish = (cancelled: boolean, displayId: number | null) => {
    if (settled) return;
    settled = true;
    cleanup();
    if (cancelled) rejectSelection(new MonitorPickerCancelledError());
    else resolveSelection(displayId);
  };

  timer = setTimeout(() => {
    finish(true, null);
  }, MONITOR_PICKER_SELECTION_TIMEOUT_MS);

  const selected = register<{ displayId?: number | null }>(
    "clips:monitor-picker-selected",
    (event) => {
      const raw = event.payload?.displayId;
      const displayId =
        typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : null;
      finish(false, displayId);
    },
  );
  const cancelled = register("clips:monitor-picker-cancelled", () => {
    finish(true, null);
  });

  const listenersReady = Promise.all([selected, cancelled])
    .then((registered) => {
      registered.forEach((unlisten) => {
        if (settled) {
          try {
            unlisten();
          } catch {
            // coercion-ok: listener teardown is best-effort after selection settles.
            // ignore
          }
          return;
        }
        unlistens.push(unlisten);
      });
    })
    .then(() => undefined)
    .catch((err) => {
      if (!settled) {
        settled = true;
        cleanup();
        rejectSelection(err);
      }
      throw err;
    });

  return { promise, listenersReady, cleanup };
}

export async function pickFullscreenRecordingDisplay(): Promise<void> {
  const selection = waitForMonitorPickerSelection();
  let shown: boolean;
  try {
    await selection.listenersReady;
    shown = await invoke<boolean>("show_monitor_picker");
  } catch (err) {
    selection.cleanup();
    throw err;
  }
  if (!shown) {
    selection.cleanup();
    return;
  }
  let displayId: number | null = null;
  try {
    displayId = await selection.promise;
  } catch (err) {
    selection.cleanup();
    await invoke("close_monitor_picker").catch(() => {});
    throw err;
  }
  try {
    await invoke("set_recording_display_override", { displayId });
  } finally {
    selection.cleanup();
    await invoke("close_monitor_picker").catch(() => {});
  }
}

async function prepareCountdownEventWaiter(
  signal: AbortSignal | undefined,
  attemptId: string,
): Promise<{
  event: Promise<string>;
  presented: Promise<void>;
  cleanup: () => void;
  startTimeout: () => void;
}> {
  let resolveEvent!: (cause: string) => void;
  let rejectEvent!: (error: Error) => void;
  const event = new Promise<string>((resolve, reject) => {
    resolveEvent = resolve;
    rejectEvent = reject;
  });
  void event.catch(() => {});
  let resolvePresented!: () => void;
  let rejectPresented!: (error: Error) => void;
  const presented = new Promise<void>((resolve, reject) => {
    resolvePresented = resolve;
    rejectPresented = reject;
  });
  void presented.catch(() => {});
  let completionTimer: ReturnType<typeof setTimeout> | null = null;
  let presentationTimer: ReturnType<typeof setTimeout> | null = null;
  let timeoutStarted = false;
  let isPresented = false;
  const unlistens: UnlistenFn[] = [];
  let done = false;
  const onKeyDown = (keyboardEvent: KeyboardEvent) => {
    if (keyboardEvent.key !== "Enter" && keyboardEvent.key !== "Escape") {
      return;
    }
    keyboardEvent.preventDefault();
    const cancelled = keyboardEvent.key === "Escape";
    void emit(cancelled ? "clips:countdown-cancel" : "clips:countdown-done", {
      attemptId,
      cause: cancelled ? "escape" : "return",
    });
  };
  window.addEventListener("keydown", onKeyDown);

  const cleanup = () => {
    window.removeEventListener("keydown", onKeyDown);
    signal?.removeEventListener("abort", onAbort);
    if (completionTimer) {
      clearTimeout(completionTimer);
      completionTimer = null;
    }
    if (presentationTimer) {
      clearTimeout(presentationTimer);
      presentationTimer = null;
    }
    for (const unlisten of unlistens.splice(0)) {
      try {
        unlisten();
      } catch {
        // ignore
      }
    }
  };
  const startCompletionTimeout = () => {
    if (done || !timeoutStarted || completionTimer !== null) return;
    completionTimer = setTimeout(() => {
      if (done) return;
      done = true;
      cleanup();
      rejectEvent(new Error("timeout waiting for clips:countdown-done"));
    }, COUNTDOWN_EVENT_TIMEOUT_MS);
  };
  const markPresented = () => {
    if (done || isPresented) return;
    isPresented = true;
    if (presentationTimer !== null) {
      clearTimeout(presentationTimer);
      presentationTimer = null;
    }
    resolvePresented();
    startCompletionTimeout();
  };
  const finish = (kind: "done" | "cancel", cause = "unknown") => {
    if (done) return;
    done = true;
    cleanup();
    if (kind === "cancel") {
      const error = new CountdownCancelledError();
      rejectPresented(error);
      rejectEvent(error);
    } else {
      resolvePresented();
      resolveEvent(cause);
    }
  };
  const onAbort = () => finish("cancel", "abort");
  if (signal?.aborted) {
    onAbort();
  } else {
    signal?.addEventListener("abort", onAbort, { once: true });
  }

  const [doneUnlisten, cancelUnlisten, presentedUnlisten] = await Promise.all([
    listen<{ attemptId?: string; cause?: string }>(
      "clips:countdown-done",
      (event) => {
        if (event.payload?.attemptId === attemptId)
          finish("done", event.payload.cause);
      },
    ),
    listen<{ attemptId?: string; cause?: string }>(
      "clips:countdown-cancel",
      (event) => {
        if (event.payload?.attemptId === attemptId)
          finish("cancel", event.payload.cause);
      },
    ),
    listen<{ attemptId?: string }>("clips:countdown-presented", (event) => {
      if (event.payload?.attemptId === attemptId) markPresented();
    }),
  ]);
  if (done) {
    doneUnlisten();
    cancelUnlisten();
    presentedUnlisten();
  } else {
    unlistens.push(doneUnlisten, cancelUnlisten, presentedUnlisten);
  }

  return {
    event,
    presented,
    cleanup,
    startTimeout() {
      if (done || timeoutStarted) return;
      timeoutStarted = true;
      if (isPresented) {
        startCompletionTimeout();
        return;
      }
      presentationTimer = setTimeout(() => {
        if (done) return;
        done = true;
        cleanup();
        const error = new Error(
          "timeout waiting for clips:countdown-presented",
        );
        rejectPresented(error);
        rejectEvent(error);
      }, COUNTDOWN_PRESENTED_TIMEOUT_MS);
    },
  };
}

async function showRegionGuidesForRecording(wantsScreen: boolean) {
  if (!wantsScreen) return;
  await invoke("show_region_guides").catch((err) => {
    console.warn("[clips-recorder] show_region_guides failed:", err);
  });
}

async function showRegionRecordBorder(region: RegionCaptureRect | null) {
  if (!region) return;
  await invoke("show_region_record_border", {
    x: region.x,
    y: region.y,
    width: region.width,
    height: region.height,
  }).catch((err) => {
    console.warn("[clips-recorder] show_region_record_border failed:", err);
  });
}

async function runRecordingCountdown(
  wantsScreen: boolean,
  signal?: AbortSignal,
  callbacks?: { onPresented?: () => void; onShown?: () => void },
  attemptId: string = crypto.randomUUID(),
) {
  if (!loadCountdownPreference()) {
    throwIfRecordingStartAborted(signal);
    await showRegionGuidesForRecording(wantsScreen);
    callbacks?.onShown?.();
    await invoke("toolbar_set_visible", { visible: true }).catch(() => {});
    callbacks?.onPresented?.();
    return;
  }
  const countdown = await prepareCountdownEventWaiter(signal, attemptId);
  throwIfRecordingStartAborted(signal);
  await showRegionGuidesForRecording(wantsScreen);
  let countdownGeneration: number;
  try {
    countdownGeneration = await guardRecordingStart(
      invoke<number>("show_countdown", { attemptId }),
      {
        signal,
        timeoutMs: COUNTDOWN_SHOW_TIMEOUT_MS,
        onLateResolve(generation) {
          void invoke("dismiss_countdown_for_generation", {
            generation,
          }).catch((error) => {
            console.warn(
              "[clips-recorder] late countdown cleanup failed:",
              error,
            );
          });
        },
      },
    );
    callbacks?.onShown?.();
    countdown.startTimeout();
    await invoke("toolbar_set_visible", { visible: true }).catch(() => {});
  } catch (err) {
    console.error("[clips-recorder] show_countdown failed:", err);
    countdown.cleanup();
    throw err;
  }
  try {
    await countdown.presented;
    callbacks?.onPresented?.();
    const cause = await countdown.event;
    console.log(`[rewind-latency] countdown completion cause=${cause}`);
  } catch (err) {
    if (isCountdownCancelledError(err)) {
      await emit("clips:toolbar-hidden").catch(() => {});
      await invoke("hide_recording_chrome").catch(() => {});
      throw err;
    }
    console.error("[clips-recorder] countdown did not complete:", err);
    throw err;
  } finally {
    countdown.cleanup();
    await invoke("finish_countdown_shortcuts", {
      generation: countdownGeneration,
    }).catch(() => {});
  }
}

function showFinalizingFeedback() {
  try {
    window.localStorage.removeItem(FINALIZING_RESULT_STORAGE_KEY);
  } catch {
    // Storage is a best-effort event-race fallback only.
  }
  // The recording pill renders the completion card in place — it holds its
  // window open via `set_toolbar_finishing` before emitting stop and consumes
  // the same upload progress/finished events — so the separate finalizing
  // window is no longer shown here.
}

export function emitRecorderSession(
  serverUrl: string | null,
  recordingId: string | null,
  localOnly: boolean,
  microphoneEnabled: boolean,
  lookbackEnabled = false,
) {
  const viewUrl =
    serverUrl && recordingId
      ? `${serverUrl.replace(/\/+$/, "")}/r/${recordingId}`
      : null;
  emit("clips:recorder-session", {
    viewUrl,
    recordingId,
    localOnly,
    microphoneEnabled,
    lookbackEnabled: !localOnly && lookbackEnabled,
  }).catch(() => {});
}

async function clearRecordingState() {
  await invoke("set_recording_state", { active: false }).catch((err) =>
    console.error("[clips-recorder] clear recording state failed:", err),
  );
}

async function publishFinalizingResult(params: {
  recordingId: string;
  viewUrl: string;
  ok: boolean;
  error?: string;
}) {
  const payload = {
    recordingId: params.recordingId,
    viewUrl: params.viewUrl,
    ok: params.ok,
    error: params.error ?? null,
    localFilePath: null,
  };
  let persisted = false;
  try {
    window.localStorage.setItem(
      FINALIZING_RESULT_STORAGE_KEY,
      JSON.stringify(payload),
    );
    persisted = true;
  } catch {
    // The event remains the normal delivery path when storage is unavailable.
  }
  await emit("clips:native-upload-finished", payload).catch((err) => {
    console.error("[clips-recorder] finalizing result event failed:", err);
    if (!persisted) {
      void invoke("hide_finalizing").catch(() => {});
    }
  });
}

function abortCreatedRecordingOnStartFailure(
  err: unknown,
  recordingPromise: Promise<{ id: string }>,
  serverUrl: string,
  authToken?: string,
) {
  const wasCancelled = isCountdownCancelledError(err);
  const diagnostics = wasCancelled
    ? { failureCode: "user_cancelled" }
    : uploadFailureDiagnostics(err);
  void recordingPromise
    .then((recording) =>
      abortRecordingUpload(
        serverUrl,
        recording.id,
        wasCancelled
          ? "Recording cancelled during countdown"
          : err instanceof Error
            ? err.message
            : String(err),
        diagnostics.failureCode,
        diagnostics.failureStage,
        diagnostics.httpStatus,
        authToken,
      ),
    )
    .catch(() => {});
}

interface RewindClipBackendStatus {
  compatibility: "compatible" | "not-compatible";
  active: boolean;
  paused: boolean;
  retrospectiveSeconds: number;
  sources: Array<"screen" | "system-audio" | "microphone" | "camera">;
}

export interface RewindCaptureSuspensionLease {
  leaseId: string | null;
  suspendedRewind: boolean;
}

function acquireRewindCaptureSuspension(options: {
  requiresScreen: boolean;
  requiresMicrophone: boolean;
}): Promise<RewindCaptureSuspensionLease> {
  return invoke<RewindCaptureSuspensionLease>(
    "rewind_capture_suspension_acquire",
    options,
  );
}

function captureSuspensionReleaser(
  lease: RewindCaptureSuspensionLease,
): () => Promise<void> {
  let releasePromise: Promise<void> | null = null;
  return () => {
    if (!lease.leaseId) return Promise.resolve();
    releasePromise ??= invoke("rewind_capture_suspension_release", {
      leaseId: lease.leaseId,
    });
    return releasePromise;
  };
}

export function recorderWithCaptureSuspension(
  handle: RecorderHandle,
  release: () => Promise<void>,
): RecorderHandle {
  const stop = handle.stop.bind(handle);
  const cancel = handle.cancel.bind(handle);
  const discardForRestart = handle.discardForRestart.bind(handle);
  let stopPromise: Promise<RecorderStopResult> | null = null;
  let cancelPromise: Promise<void> | null = null;
  let discardPromise: Promise<RestartHandoff> | null = null;
  handle.stop = async () => {
    if (stopPromise) return stopPromise;
    if (cancelPromise) {
      await cancelPromise;
      throw new Error("Recording was already cancelled");
    }
    if (discardPromise) {
      await discardPromise;
      throw new Error("Recording was already discarded for a restart");
    }
    const attempt = (async () => {
      try {
        return await stop();
      } finally {
        await release();
      }
    })();
    stopPromise = attempt;
    // Let a failed stop be retried: the wrapped handle decides whether a
    // retry is possible (it replays the error once its stop was sent).
    attempt.catch(() => {
      if (stopPromise === attempt) stopPromise = null;
    });
    return attempt;
  };
  handle.cancel = async () => {
    if (cancelPromise) return cancelPromise;
    if (stopPromise) {
      try {
        await stopPromise;
      } finally {
        await cancel();
      }
      return;
    }
    cancelPromise = (async () => {
      try {
        const handoff = await discardPromise;
        await cancel();
        [handoff?.displayStream, handoff?.audioStream].forEach((stream) =>
          stream?.getTracks().forEach((track) => track.stop()),
        );
      } finally {
        await release();
      }
    })();
    return cancelPromise;
  };
  handle.discardForRestart = async () => {
    if (discardPromise) return discardPromise;
    if (stopPromise) {
      await stopPromise;
      throw new Error("Recording was already stopped");
    }
    if (cancelPromise) {
      await cancelPromise;
      throw new Error("Recording was already cancelled");
    }
    discardPromise = (async () => {
      const handoff = await discardForRestart();
      await release().catch((err) =>
        console.error(
          "[clips-recorder] capture suspension release failed after restart discard:",
          err,
        ),
      );
      return handoff;
    })();
    return discardPromise;
  };
  return handle;
}

function recorderWithRewindOriginLifecycle(
  handle: RecorderHandle,
  recordingId: string | null,
): RecorderHandle {
  if (!recordingId) return handle;

  const stop = handle.stop.bind(handle);
  const cancel = handle.cancel.bind(handle);
  const discardForRestart = handle.discardForRestart.bind(handle);
  let stopStarted = false;
  let cancelPromise: Promise<void> | null = null;
  let discardPromise: Promise<RestartHandoff> | null = null;

  handle.stop = async () => {
    stopStarted = true;
    return stop();
  };
  handle.cancel = async () => {
    if (cancelPromise) return cancelPromise;
    cancelPromise = (async () => {
      await cancel();
      if (!stopStarted) forgetRewindClipOrigin(recordingId);
    })();
    return cancelPromise;
  };
  handle.discardForRestart = async () => {
    if (discardPromise) return discardPromise;
    discardPromise = (async () => {
      const handoff = await discardForRestart();
      forgetRewindClipOrigin(recordingId);
      return handoff;
    })();
    return discardPromise;
  };
  return handle;
}

/** The "Preparing recording" overlay shown after the countdown until capture
 * is live. If it cannot be closed, a notification says the recording is
 * running and the screen closes when the recording stops. */
function preparingOverlay(): PreparingOverlay {
  return {
    show: () => invoke("show_preparing"),
    hide: () => invoke("hide_preparing"),
    onShowFailed: () => {
      void submitNativeNotification({
        title: "Recording is not live yet",
        body: "The Preparing screen could not be shown. Clips is still setting up; recording starts in a moment.",
      }).catch(() => {});
    },
    onHideFailed: () => {
      void submitNativeNotification({
        title: "Clips is recording",
        body: "The Preparing screen could not be closed. Your recording is running; the screen closes when you stop it.",
      }).catch(() => {});
    },
  };
}

async function tryStartRewindFullscreenRecording(
  params: StartParams,
  wantsCamera: boolean,
  wantsAudio: boolean,
  audioCue: AudioCue,
): Promise<RecorderHandle | null> {
  // Which capture session this start owns (see claimCaptureSession).
  let captureGeneration = 0;
  if (
    params.mode === "camera" ||
    (wantsCamera && params.localRecordingMode === "separate") ||
    (params.source ?? "window") !== "full-screen"
  ) {
    return null;
  }
  const status = await invoke<RewindClipBackendStatus>(
    "rewind_clip_status",
  ).catch(() => null);
  if (!status || status.compatibility !== "compatible" || status.active) {
    return null;
  }

  const localRecordingMode = params.localRecordingMode ?? "off";
  const localOnly = localRecordingMode !== "off";
  const folderName = localOnly ? createLocalRecordingFolderName() : "";
  const includeMic = wantsAudio;
  const includeSystemAudio = params.systemAudioOn !== false;
  const hasAudio = includeMic || includeSystemAudio;
  let id = folderName;
  let uploadMode: UploadMode = "buffered";
  let transcriptionCapture: TranscriptionCapture | null = null;
  let transcriptionAborted = false;
  let transcriptFailureSaved = false;
  let countdownFailed = false;
  let countdownFailure: unknown;
  const startupId = crypto.randomUUID();
  const assertStartupActive = () => {
    throwIfRecordingStartAborted(params.signal);
    if (countdownFailed) throw countdownFailure;
  };
  const saveTranscriptFailure = async (
    failureReason: string,
  ): Promise<boolean> => {
    if (localOnly || !hasAudio || transcriptFailureSaved || !id) return false;
    transcriptFailureSaved = true;
    return saveRecordingTranscriptFailure(
      params.serverUrl,
      id,
      failureReason,
      params.authToken,
    );
  };
  const canTranscribeLocally = !localOnly && includeMic;
  const startRewindTranscription = async () => {
    if (!canTranscribeLocally || transcriptionCapture) return;
    await params.pendingTranscriptionTeardown;
    if (transcriptionAborted) return;
    const capture = await startTranscriptionCapture(
      { deviceId: params.micId, label: params.micLabel },
      includeSystemAudio,
    ).catch((err) => {
      if (params.signal?.aborted) throw err;
      console.warn("[clips-recorder] rewind transcription start failed:", err);
      return null;
    });
    if (transcriptionAborted) {
      await capture?.cancel().catch(() => {});
      return;
    }
    transcriptionCapture = capture;
    if (!capture && shouldSaveLocalTranscriptionStartupFailure()) {
      void saveTranscriptFailure(TRANSCRIPTION_START_FAILURE);
    }
  };
  const countdownController = new AbortController();
  const countdownSignal = params.signal
    ? AbortSignal.any([params.signal, countdownController.signal])
    : countdownController.signal;
  const recordingPromise = localOnly
    ? Promise.resolve<{ id: string; uploadMode: UploadMode }>({
        id: folderName,
        uploadMode: "buffered",
      })
    : (async () => {
        const title = await captureTitleForRecording({
          mode: params.mode,
          source: params.source,
        });
        return createServerRecording(
          params.serverUrl,
          wantsCamera,
          hasAudio,
          title,
          {
            mimeType: NATIVE_FULLSCREEN_MIME_TYPE,
            requestStreaming: true,
            streamingUploadClient: "desktop-native",
            captureMetadata: recordingCaptureMetadata({
              captureMode: params.captureQuality ?? "normal",
            }),
            authToken: params.authToken,
            announceStorageSetup: true,
            signal: params.signal,
          },
        );
      })();
  try {
    const recording = await prepareRewindRecordingStart({
      async prepare() {
        const preparedRecording = await recordingPromise;
        assertStartupActive();
        id = preparedRecording.id;
        uploadMode = preparedRecording.uploadMode ?? "buffered";
        await guardRecordingStart(
          invoke<RewindClipBackendStatus>("rewind_clip_prepare", {
            startupId,
            artifactLabel: id,
            serverUrl: localOnly ? null : params.serverUrl,
            recordingId: localOnly ? null : id,
            authToken: localOnly ? null : (params.authToken ?? ""),
            cookie: localOnly ? null : (params.cookie ?? ""),
            includeMic,
            includeSystemAudio,
            hasCamera: wantsCamera,
          }),
          {
            signal: countdownSignal,
            onLateResolve: () => {
              void invoke("rewind_clip_cancel", { startupId }).catch(() => {});
            },
          },
        );
        assertStartupActive();
        await startRewindTranscription();
        assertStartupActive();
        return preparedRecording;
      },
      async countdown() {
        try {
          await runRecordingCountdown(
            true,
            countdownSignal,
            undefined,
            params.countdownAttemptId,
          );
          console.log("[rewind-latency] countdown completed");
        } catch (err) {
          countdownFailed = true;
          countdownFailure = err;
          throw err;
        }
      },
      cancelCountdown() {
        countdownController.abort();
      },
      preparing: preparingOverlay(),
      async beforeActivate() {
        await audioCue.playBeforeCapture(params.signal);
      },
      async activate(preparedRecording, captureLive) {
        throwIfRecordingStartAborted(params.signal);
        const activationStarted = performance.now();
        captureGeneration = claimCaptureSession();
        params.onCaptureStartAttempted?.(
          localOnly ? null : preparedRecording.id || null,
        );
        const startPromise =
          invoke<RewindClipBackendStatus>("rewind_clip_start");
        // Not raced against Stop: once the start is sent, Rewind may already
        // be capturing. A Stop now lets the start finish and then stops and
        // saves the take (see startRecording); only a failed or timed-out
        // start cancels.
        await guardRecordingStart(startPromise);
        if (localOnly) {
          params.onCaptureStartRequested?.(null, preparedRecording.id || null);
        } else {
          params.onCaptureStartRequested?.(preparedRecording.id || null);
        }
        // Capture is live: take Preparing down now, not after the timeline
        // reset below.
        captureLive();
        console.log(
          `[rewind-latency] countdown completion to start acknowledgement ${Math.round(performance.now() - activationStarted)}ms`,
        );
        await transcriptionCapture?.resetTimeline().catch((err) => {
          console.warn(
            "[clips-recorder] transcription timeline reset failed:",
            err,
          );
        });
        return preparedRecording;
      },
    });
    id = recording.id;
  } catch (err) {
    transcriptionAborted = true;
    await (transcriptionCapture as TranscriptionCapture | null)
      ?.cancel()
      .catch(() => {});
    if (id) forgetRewindClipOrigin(id);
    await invoke("rewind_clip_cancel", { startupId }).catch(() => {});
    audioCue.cleanup();
    if (!localOnly && (!id || isCountdownCancelledError(err))) {
      abortCreatedRecordingOnStartFailure(
        err,
        recordingPromise,
        params.serverUrl,
        params.authToken,
      );
    }
    if (!localOnly && id && !isCountdownCancelledError(err)) {
      const diagnostics = uploadFailureDiagnostics(err);
      await abortRecordingUpload(
        params.serverUrl,
        id,
        err instanceof Error ? err.message : String(err),
        diagnostics.failureCode,
        diagnostics.failureStage,
        diagnostics.httpStatus,
        params.authToken,
      );
    }
    throw err;
  }

  let stopped = false;
  let stopPromise: Promise<RecorderStopResult> | null = null;
  // Set once the Rewind stop command has been sent (see stop()).
  let stopDispatched = false;
  let cancelPromise: Promise<void> | null = null;
  let discardPromise: Promise<RestartHandoff> | null = null;
  let stateUnlistens: UnlistenFn[] = [];
  let tickHandle: ReturnType<typeof setInterval> | null = null;
  let pausedAt: number | null = null;
  let pauseRequestedAt: number | null = null;
  let accumulatedPauseMs = 0;
  const startedAt = Date.now();
  let pauseQueue: PauseTransitionQueue | null = null;

  const emitState = (
    paused = pauseQueue?.getDesiredPaused() ?? pausedAt !== null,
  ) => {
    emit(
      "clips:recorder-state",
      recordingClockState({
        paused,
        now: Date.now(),
        startedAt,
        accumulatedPauseMs,
        pausedAt,
        pauseRequestedAt,
      }),
    ).catch(() => {});
  };
  const cleanupUi = () => {
    pauseQueue?.dispose();
    if (tickHandle) window.clearInterval(tickHandle);
    tickHandle = null;
    stateUnlistens.forEach((unlisten) => unlisten());
    stateUnlistens = [];
  };

  const endSession = async () => {
    await invoke("hide_overlays").catch(() => {});
    await clearRecordingState();
  };

  const discardTake = async (forRestart: boolean): Promise<RestartHandoff> => {
    stopped = true;
    cleanupUi();
    transcriptionAborted = true;
    const transcriptionTornDown = transcriptionCapture
      ?.cancel()
      .catch((err) => {
        console.warn("[clips-recorder] transcription cancel failed:", err);
      });
    await invoke("rewind_clip_cancel", { startupId }).catch(() => {});
    audioCue.cleanup();
    if (forRestart) {
      await invoke("hide_recording_chrome").catch(() => {});
    } else {
      await endSession();
    }
    if (!localOnly && id) {
      forgetRewindClipOrigin(id);
      void cleanupCancelledRemoteRecording(
        params.serverUrl,
        id,
        params.authToken,
      ).catch((err) => {
        console.warn(
          "[clips-recorder] cancelled recording cleanup failed:",
          err,
        );
      });
    }
    return {
      displayStream: null,
      audioStream: null,
      transcriptionTornDown: forRestart
        ? (transcriptionTornDown ?? null)
        : null,
    };
  };

  const handle: RecorderHandle = {
    getCaptureInfo: () =>
      captureInfo({
        recordingId: id,
        captureMode: "normal",
        startedAtMs: startedAt,
        trackReportedFrameRate: null,
      }),
    async stop() {
      if (stopPromise) return stopPromise;
      if (cancelPromise) {
        await cancelPromise;
        throw new Error("Recording was already cancelled");
      }
      if (discardPromise) {
        await discardPromise;
        throw new Error("Recording was already discarded for a restart");
      }
      if (stopped) return { recordingId: id, viewUrl: `/r/${id}` };
      stopPromise = (async () => {
        stopped = true;
        if (!localOnly) showFinalizingFeedback();
        try {
          if (localOnly) {
            const savePromise = invokeCaptureStop<NativeFullscreenSaveResult>(
              "rewind_clip_stop_and_save",
              {
                folderName,
                fileRole: "desktop",
                includeMic,
                includeSystemAudio,
                expectedStartupId: startupId,
              },
              captureGeneration,
            );
            stopDispatched = true;
            cleanupUi();
            savePromise.catch(() => {});
            await invoke("hide_recording_chrome").catch(() => {});
            if (wantsCamera) await invoke("close_bubble").catch(() => {});
            const saved = await savePromise;
            return {
              recordingId: saved.recordingId,
              viewUrl: "",
              localOnly: true,
              localFolder: saved.folderPath,
              localFiles: [saved.file],
            };
          }

          const viewUrl = `/r/${id}`;
          const stopStarted = performance.now();
          const uploadPromise = invokeCaptureStop<NativeFullscreenUploadResult>(
            "rewind_clip_stop_and_upload",
            {
              serverUrl: params.serverUrl,
              recordingId: id,
              authToken: params.authToken ?? "",
              cookie: params.cookie ?? "",
              uploadMode,
              includeMic,
              includeSystemAudio,
              hasCamera: wantsCamera,
              expectedStartupId: startupId,
            },
            captureGeneration,
          );
          stopDispatched = true;
          cleanupUi();
          console.log(
            `[rewind-latency] stop command dispatched in ${Math.round(performance.now() - stopStarted)}ms`,
          );
          uploadPromise.catch(() => {});
          const capturedTranscript = await transcriptionCapture
            ?.stop()
            .catch((err) => {
              console.warn("[clips-recorder] transcript stop failed:", err);
              return null;
            });
          const transcriptSavePromise = capturedTranscript?.text.trim()
            ? saveRecordingTranscript(
                params.serverUrl,
                id,
                capturedTranscript,
                params.authToken,
              )
            : hasAudio
              ? saveTranscriptFailure(NO_SPEECH_TRANSCRIPT_FAILURE)
              : Promise.resolve(true);
          await invoke("hide_recording_chrome").catch(() => {});
          if (wantsCamera) await invoke("close_bubble").catch(() => {});
          try {
            const uploaded = await uploadPromise;
            if (uploaded.verificationPending) {
              scheduleNativeBackupCleanupAfterProcessing({
                serverUrl: params.serverUrl,
                recordingId: id,
                authToken: params.authToken,
              });
            }
            if (
              !(await transcriptSavePromise) &&
              capturedTranscript?.text.trim()
            ) {
              void saveRecordingTranscript(
                params.serverUrl,
                id,
                capturedTranscript,
                params.authToken,
              );
            }
            return { recordingId: uploaded.recordingId, viewUrl };
          } catch (err) {
            if (
              await recoverAcceptedNativeRecordingAfterFinalizeError({
                serverUrl: params.serverUrl,
                recordingId: id,
                authToken: params.authToken,
              })
            ) {
              return { recordingId: id, viewUrl };
            }
            await interruptRecordingUpload(
              params.serverUrl,
              id,
              err instanceof Error ? err.message : String(err),
              params.authToken,
              undefined,
              undefined,
              uploadFailureDiagnostics(err),
            );
            throw err;
          }
        } finally {
          audioCue.cleanup();
          await clearRecordingState();
        }
      })();
      // A stop that failed before its Rewind command was sent left capture
      // running: let a later stop() try again instead of replaying the error.
      const attempt = stopPromise;
      attempt.catch(() => {
        if (!stopDispatched && stopPromise === attempt) {
          stopPromise = null;
          stopped = false;
        }
      });
      return stopPromise;
    },
    async cancel() {
      if (cancelPromise) return cancelPromise;
      if (discardPromise) {
        cancelPromise = discardPromise.then(endSession);
        return cancelPromise;
      }
      if (stopped) return;
      cancelPromise = discardTake(false).then(() => {});
      return cancelPromise;
    },
    async discardForRestart() {
      if (discardPromise) return discardPromise;
      if (cancelPromise) {
        await cancelPromise;
        throw new Error("Recording was already cancelled");
      }
      if (stopped) {
        throw new Error("Recording already finished — nothing to restart");
      }
      discardPromise = discardTake(true);
      return discardPromise;
    },
  };

  pauseQueue = createPauseTransitionQueue({
    apply: (paused) =>
      invoke(paused ? "rewind_clip_pause" : "rewind_clip_resume"),
    onRequested(paused) {
      if (paused && pausedAt === null && pauseRequestedAt === null) {
        pauseRequestedAt = Date.now();
      }
      emitState(paused);
    },
    onApplied(paused) {
      if (paused) {
        pausedAt = pauseRequestedAt ?? Date.now();
      } else {
        if (pausedAt !== null) accumulatedPauseMs += Date.now() - pausedAt;
        pausedAt = null;
      }
      pauseRequestedAt = null;
      void (
        paused ? transcriptionCapture?.pause() : transcriptionCapture?.resume()
      )?.catch(() => {});
      emitState(paused);
    },
    onError(_err, _attemptedPaused) {
      pauseRequestedAt = null;
      emitState(pauseQueue?.getAppliedPaused() ?? pausedAt !== null);
    },
  });
  stateUnlistens = await Promise.all([
    listen("clips:recorder-pause", () => pauseQueue?.request(true)),
    listen("clips:recorder-resume", () => pauseQueue?.request(false)),
    listen("clips:recorder-toggle-pause", () =>
      pauseQueue?.request(
        !(pauseQueue?.getDesiredPaused() ?? pausedAt !== null),
      ),
    ),
    listen("clips:recorder-stop", (event) => {
      if (!recorderStopTargetsRecording(event.payload, id)) return;
      void handle.stop().catch((error) => {
        console.error("[clips-recorder] Rewind handle.stop() threw:", error);
      });
    }),
    // Deleting a recording needs the toolbar's confirmation; the raw cancel
    // shortcut only asks for it (see RECORDER_DISCARD_EVENT).
    listen(RECORDER_DISCARD_EVENT, () => {
      void handle.cancel().catch((error) => {
        console.error("[clips-recorder] Rewind handle.cancel() threw:", error);
      });
    }),
    listen("clips:toolbar-ready", () => {
      emit("clips:toolbar-enabled", !stopped).catch(() => {});
      emitRecorderSession(
        localOnly ? null : params.serverUrl,
        id || null,
        localOnly,
        params.micOn,
        params.lookbackEnabled === true,
      );
      emitState();
    }),
  ]);
  tickHandle = window.setInterval(emitState, 500);
  emit("clips:toolbar-sync").catch(() => {});
  emit("clips:toolbar-enabled", true).catch(() => {});
  emitRecorderSession(
    localOnly ? null : params.serverUrl,
    id || null,
    localOnly,
    params.micOn,
    params.lookbackEnabled === true,
  );
  emitState();
  return handle;
}

async function startNativeFullscreenRecording(
  params: StartParams,
  wantsCamera: boolean,
  wantsAudio: boolean,
  audioCue: AudioCue,
): Promise<RecorderHandle> {
  console.log("[clips-recorder] using native macOS capture");
  // Which capture session this start owns (see claimCaptureSession).
  let captureGeneration = 0;
  const localRecordingMode = params.localRecordingMode ?? "off";
  const localOnly = localRecordingMode !== "off";
  const includeCameraOverlay = wantsCamera && localRecordingMode !== "separate";
  const localFolderName = localOnly ? createLocalRecordingFolderName() : "";
  const streamCleanups: Array<() => void> = [() => audioCue.cleanup()];
  let id = "";
  let warmedRecordingId = "";
  let uploadMode: UploadMode = "buffered";
  let ownStorage = false;
  let localCameraExport: LocalRecordingExportHandle | null = null;
  let localCameraStream: MediaStream | null = null;
  let localOwnsCameraStream = false;
  let bubbleCaptureExcluded = false;
  let captureRegion: RegionCaptureRect | null = null;
  let transcriptionCapture: TranscriptionCapture | null = null;
  let countdownPromise: Promise<void> | null = null;
  const captureSuspensionCleanup: {
    release: (() => Promise<void>) | null;
  } = { release: null };
  const countdownController = new AbortController();
  const countdownSignal = params.signal
    ? AbortSignal.any([params.signal, countdownController.signal])
    : countdownController.signal;
  let startupFailed = false;
  const assertStartupActive = () => {
    throwIfRecordingStartAborted(params.signal);
    if (startupFailed) throw new RecordingStartCancelledError();
  };
  let startedAt = 0;
  let nativeStartUncertaintyMs = 0;
  let nativeTranscriptFailureSaved = false;
  const wantsSystemAudio = shouldRequestSystemAudio(true, params.systemAudioOn);
  const wantsRecordedAudio = wantsAudio || wantsSystemAudio;
  const canTranscribeLocally =
    shouldStartLocalRecordingTranscription(wantsAudio);
  const micDeviceLabel = params.micLabel?.trim() || null;
  const saveTranscriptFailure = async (
    failureReason: string,
  ): Promise<boolean> => {
    if (!wantsRecordedAudio || nativeTranscriptFailureSaved || !id)
      return false;
    nativeTranscriptFailureSaved = true;
    return saveRecordingTranscriptFailure(
      params.serverUrl,
      id,
      failureReason,
      params.authToken,
    );
  };
  const startNativeTranscriptionBeforeRecording = async () => {
    if (localOnly || !canTranscribeLocally || transcriptionCapture) return;
    await params.pendingTranscriptionTeardown;
    assertStartupActive();
    transcriptionCapture = await guardRecordingStart(
      startTranscriptionCapture(
        {
          deviceId: params.micId,
          label: micDeviceLabel,
        },
        wantsSystemAudio,
      ),
      {
        signal: params.signal,
        onLateResolve: (capture) => {
          void capture?.cancel().catch(() => {});
        },
      },
    );
    if (params.signal?.aborted) {
      await transcriptionCapture?.cancel().catch(() => {});
      transcriptionCapture = null;
      throw new RecordingStartCancelledError();
    }
    if (
      canTranscribeLocally &&
      !transcriptionCapture &&
      shouldSaveLocalTranscriptionStartupFailure()
    ) {
      void saveTranscriptFailure(TRANSCRIPTION_START_FAILURE);
    }
  };

  try {
    throwIfRecordingStartAborted(params.signal);
    await invoke("park_popover_offscreen").catch(() => {});
    emit("clips:popover-visible", false).catch(() => {});

    if (params.source === "region") {
      captureRegion = await selectRegionForRecording();
      await showRegionRecordBorder(captureRegion);
    }
    if (localOnly && localRecordingMode === "separate" && wantsCamera) {
      localCameraStream =
        params.preAcquiredCameraStream ??
        (await getCameraStreamWithFallback(params.cameraId));
      localOwnsCameraStream =
        localCameraStream !== params.preAcquiredCameraStream;
      localCameraExport = await prepareLocalRecordingExport(
        [
          {
            role: "camera",
            stream: streamFromTracks(localCameraStream.getVideoTracks()),
          },
        ],
        { folderName: localFolderName },
      );
      await invoke("set_bubble_capture_excluded", {
        excluded: true,
      }).catch((err) => {
        console.warn(
          "[clips-recorder] could not exclude bubble from native local desktop capture:",
          err,
        );
      });
      bubbleCaptureExcluded = true;
    }

    countdownPromise = runRecordingCountdown(
      true,
      countdownSignal,
      undefined,
      params.countdownAttemptId,
    );
    void countdownPromise.catch((error) => {
      startupFailed = true;
    });
    console.log(
      localOnly
        ? "[clips-recorder] preparing native local recording"
        : "[clips-recorder] preparing native recording",
    );
    const captureParams = {
      includeAudio: wantsAudio,
      captureSystemAudio: wantsSystemAudio,
      includeCameraOverlay,
      micDeviceId: params.micId || null,
      micDeviceLabel,
      captureRegion,
      captureFrameRate: captureFrameRate(params.captureQuality ?? "normal"),
    };
    const warmMic = async (recordingId: string) => {
      assertStartupActive();
      warmedRecordingId = recordingId;
      params.onCaptureIdentityAvailable?.(recordingId);
      const activeCountdown = countdownPromise;
      if (!activeCountdown) {
        throw new Error("Native recording countdown was not started");
      }
      await activeCountdown;
      await audioCue.playBeforeCapture();
      assertStartupActive();
      const captureSuspension = await guardRecordingStart(
        acquireRewindCaptureSuspension({
          requiresScreen: true,
          requiresMicrophone: wantsAudio,
        }),
        {
          signal: params.signal,
          onLateResolve: (lease) => {
            void captureSuspensionReleaser(lease)().catch((err) =>
              console.error(
                "[clips-recorder] late Rewind suspension cleanup failed:",
                err,
              ),
            );
          },
        },
      );
      captureSuspensionCleanup.release =
        captureSuspensionReleaser(captureSuspension);
      if (params.maxDurationMs !== undefined) {
        assertStartupActive();
        return;
      }
      // An IPC timeout does not stop native work. Fail the startup on timeout;
      // never let begin race a warm invoke that is still creating its stream.
      await guardRecordingStart(
        invoke("native_fullscreen_recording_warm", {
          recordingId,
          ...captureParams,
          ownStorage,
        }),
        { signal: params.signal },
      );
      assertStartupActive();
    };
    const clickStartedAt = Date.now();
    let beginStartedAt = 0;
    let beginInfo: NativeFullscreenStartInfo;
    // Everything from here until capture is live sits inside one try/finally,
    // so Preparing can show for any slow step after the countdown (server
    // create, start cue, warm-up, native begin) and is hidden on every exit,
    // including a cancellation between preparation and begin.
    const preparing = showPreparingAfterCountdown(
      countdownPromise,
      preparingOverlay(),
    );
    try {
      if (localOnly) {
        id = localFolderName;
        const warmPromise = (async () => {
          const warmStartedAt = Date.now();
          await warmMic(id);
          console.log(
            `[clips-recorder] native warm durations: warmMs=${Date.now() - warmStartedAt}`,
          );
        })();
        await Promise.all([countdownPromise, warmPromise]);
      } else {
        const captureTitlePromise = captureTitleForRecording({
          mode: params.mode,
          ...(params.source ? { source: params.source } : {}),
        });
        const recordingPromise = (async () => {
          const captureTitle = await captureTitlePromise;
          assertStartupActive();
          const createStartedAt = Date.now();
          const recordingId = crypto.randomUUID();
          params.onRecordingIdChosen?.(recordingId);
          try {
            return await createServerRecording(
              params.serverUrl,
              wantsCamera,
              wantsRecordedAudio,
              captureTitle,
              {
                id: recordingId,
                mimeType: NATIVE_FULLSCREEN_MIME_TYPE,
                requestStreaming: true,
                streamingUploadClient: "desktop-native",
                captureMetadata: recordingCaptureMetadata({
                  captureMode: params.captureQuality ?? "normal",
                }),
                authToken: params.authToken,
                announceStorageSetup: true,
                trashIfCancelled: params.maxDurationMs !== undefined,
                ...(params.signal ? { signal: params.signal } : {}),
              },
            );
          } finally {
            console.log(
              `[clips-recorder] createServerRecording durationMs=${Date.now() - createStartedAt}`,
            );
          }
        })();
        const warmAndId = planNativeFullscreenWarmOverlap({
          createRecording: async () => {
            const createRes = await recordingPromise;
            assertStartupActive();
            ownStorage = createRes.ownStorage;
            return createRes;
          },
          startTranscription: async () => {
            const transcriptionStartedAt = Date.now();
            try {
              await startNativeTranscriptionBeforeRecording();
            } finally {
              console.log(
                `[clips-recorder] transcription warm durationMs=${Date.now() - transcriptionStartedAt}`,
              );
            }
          },
          warmMic: async (recordingId) => {
            const warmStartedAt = Date.now();
            try {
              await warmMic(recordingId);
            } finally {
              console.log(
                `[clips-recorder] native warm durationMs=${Date.now() - warmStartedAt}`,
              );
            }
          },
        });
        let createRes: Awaited<typeof warmAndId>;
        try {
          [, createRes] = await Promise.all([countdownPromise, warmAndId]);
        } catch (err) {
          abortCreatedRecordingOnStartFailure(
            err,
            recordingPromise,
            params.serverUrl,
            params.authToken,
          );
          throw err;
        }
        id = createRes.id;
        // createServerRecording already maps a missing uploadMode to "buffered".
        uploadMode = createRes.uploadMode;
      }

      await countdownPromise;
      assertStartupActive();
      await params.confirmBegin?.();
      assertStartupActive();
      beginStartedAt = Date.now();
      captureGeneration = claimCaptureSession();
      params.onCaptureStartAttempted?.(localOnly ? null : id || null);
      const beginPromise = invoke<NativeFullscreenStartInfo>(
        "native_fullscreen_recording_begin",
        {
          recordingId: id,
          ...captureParams,
          localOnly,
          hasCamera: wantsCamera,
          maxDurationMs: params.maxDurationMs,
          displayId: params.displayId,
          uploadMode,
          ownStorage,
          richTracks: params.richTracks === true,
          cameraLabel:
            params.richTracks === true && wantsCamera
              ? params.preAcquiredCameraStream?.getVideoTracks()[0]?.label ||
                params.cameraLabel
              : undefined,
        },
      );
      // Not raced against Stop: once begin is sent, capture may be live. A Stop
      // now lets begin finish and then stops and saves the take (see
      // startRecording); only a failed or timed-out begin cancels.
      beginInfo = await guardRecordingStart(beginPromise);
      // Report capture as started in the same tick begin succeeds: a stop that
      // lands while Preparing is still closing must keep the take, not be
      // treated as a startup cancellation.
      params.onCaptureStartRequested?.(
        localOnly ? null : id || null,
        id || null,
      );
    } finally {
      // Never blocks the start: done() logs and retries a failed hide itself.
      void preparing.done();
    }
    console.log(
      `[clips-recorder] native begin durationMs=${Date.now() - beginStartedAt} clickToLiveMs=${Date.now() - clickStartedAt}`,
    );
    await (transcriptionCapture as TranscriptionCapture | null)
      ?.resetTimeline()
      .catch((err) => {
        console.warn(
          "[clips-recorder] transcription timeline reset failed:",
          err,
        );
      });
    // No startup-abort check past this point: capture is live and the app was
    // told so. A Stop that lands now must keep the take; the caller stops the
    // returned handle instead of this path cancelling native capture.
    startedAt = beginInfo.startedAtMs;
    nativeStartUncertaintyMs = beginInfo.startUncertaintyMs;
    emit("clips:toolbar-enabled", true).catch(() => {});
    emitRecorderSession(
      localOnly ? null : params.serverUrl,
      id || null,
      localOnly,
      params.micOn,
      params.lookbackEnabled === true,
    );
    emit("clips:recorder-state", {
      paused: false,
      elapsedMs: 0,
    }).catch(() => {});
    localCameraExport?.start(2_000);
  } catch (err) {
    startupFailed = true;
    if (countdownPromise) {
      countdownController.abort();
      await emit("clips:countdown-cancel", {
        attemptId: params.countdownAttemptId,
      }).catch(() => {});
      await countdownPromise.catch(() => {});
    }
    await localCameraExport?.cancel().catch(() => {});
    await (transcriptionCapture as TranscriptionCapture | null)
      ?.cancel()
      .catch((cancelErr) => {
        console.warn(
          "[clips-recorder] native transcription cancel after start failure failed:",
          cancelErr,
        );
      });
    let teardownError: unknown = null;
    const nativeTakeId = id || warmedRecordingId;
    if (nativeTakeId) {
      await invoke("native_fullscreen_recording_cancel", {
        expectedRecordingId: nativeTakeId,
        confirmTeardown: params.maxDurationMs !== undefined,
      }).catch((cancelErr) => {
        teardownError = cancelErr;
      });
    }
    if (bubbleCaptureExcluded) {
      await invoke("set_bubble_capture_excluded", {
        excluded: false,
      }).catch(() => {});
    }
    if (localOwnsCameraStream) {
      localCameraStream?.getTracks().forEach((track) => track.stop());
    }
    streamCleanups.forEach((cleanup) => cleanup());
    if (!localOnly && id) {
      const diagnostics = uploadFailureDiagnostics(err);
      await abortRecordingUpload(
        params.serverUrl,
        id,
        err instanceof Error ? err.message : String(err),
        diagnostics.failureCode,
        diagnostics.failureStage,
        diagnostics.httpStatus,
        params.authToken,
      );
      if (params.maxDurationMs !== undefined) {
        await trashRecording(params.serverUrl, id, params.authToken);
      }
    }
    await captureSuspensionCleanup
      .release?.()
      .catch((releaseError) =>
        console.error(
          "[clips-recorder] Rewind suspension release after startup failure failed:",
          releaseError,
        ),
      );
    if (teardownError !== null && params.maxDurationMs !== undefined) {
      throw new RecordingTeardownUnconfirmedError(teardownError);
    }
    throw nativeCaptureError(err) ?? err;
  }

  let stopped = false;
  let stopPromise: Promise<RecorderStopResult> | null = null;
  // Set once the native stop command has been sent (see stop()).
  let stopDispatched = false;
  let cancelPromise: Promise<void> | null = null;
  let discardPromise: Promise<RestartHandoff> | null = null;
  let stateUnlistens: UnlistenFn[] = [];
  let tickHandle: ReturnType<typeof setInterval> | null = null;
  let segmentRotateHandle: ReturnType<typeof setInterval> | null = null;
  let segmentRotateInFlight = false;
  let pausedAt: number | null = null;
  let pauseRequestedAt: number | null = null;
  let accumulatedPauseMs = 0;
  let pauseQueue: PauseTransitionQueue | null = null;

  function clearSegmentRotator() {
    if (segmentRotateHandle) {
      clearInterval(segmentRotateHandle);
      segmentRotateHandle = null;
    }
  }

  function startSegmentRotator() {
    clearSegmentRotator();
    segmentRotateHandle = setInterval(() => {
      if (
        stopped ||
        pauseQueue?.getDesiredPaused() ||
        pausedAt !== null ||
        segmentRotateInFlight
      ) {
        return;
      }
      segmentRotateInFlight = true;
      invoke("native_fullscreen_recording_rotate_segment")
        .catch((err) => {
          const message = err instanceof Error ? err.message : String(err);
          console.warn("[clips-recorder] native segment rotation failed:", err);
          if (
            !stopped &&
            pausedAt === null &&
            message.includes("paused recording")
          ) {
            pausedAt = Date.now();
            pauseQueue?.synchronize(true);
            emitState();
          }
        })
        .finally(() => {
          segmentRotateInFlight = false;
        });
    }, NATIVE_FULLSCREEN_SEGMENT_MS);
  }

  function emitState(
    paused = pauseQueue?.getDesiredPaused() ?? pausedAt !== null,
  ) {
    emit(
      "clips:recorder-state",
      recordingClockState({
        paused,
        now: Date.now(),
        startedAt,
        accumulatedPauseMs,
        pausedAt,
        pauseRequestedAt,
      }),
    ).catch(() => {});
  }

  const endSession = async () => {
    await invoke("hide_overlays").catch(() => {});
  };

  const removeDiscardedClip = async (remove: () => Promise<boolean>) => {
    const clipNotRemoved = (reason: string) =>
      new Error(
        `The discarded agent take stopped, but its Clip ${id} could not be removed: ${reason}`,
      );
    const removed = await remove().catch((cause: unknown) => {
      throw clipNotRemoved(
        cause instanceof Error ? cause.message : String(cause),
      );
    });
    if (!removed) throw clipNotRemoved("Clips refused to trash it.");
  };

  const removeStoppedAgentTake = async (
    stopping: Promise<RecorderStopResult>,
  ) => {
    await stopping.catch((cause: unknown) => {
      if (cause instanceof RecordingTeardownUnconfirmedError) throw cause;
    });
    await removeDiscardedClip(() =>
      trashRecording(params.serverUrl, id, params.authToken),
    );
  };

  const discardTake = async (forRestart: boolean): Promise<RestartHandoff> => {
    stopped = true;
    clearSegmentRotator();
    pauseQueue?.dispose();
    if (tickHandle) {
      clearInterval(tickHandle);
      tickHandle = null;
    }
    stateUnlistens.forEach((u) => u());
    stateUnlistens = [];
    const transcriptionTornDown = transcriptionCapture
      ?.cancel()
      .catch((err) => {
        console.warn(
          "[clips-recorder] native transcription cancel failed:",
          err,
        );
      });
    await localCameraExport?.cancel().catch(() => {});
    let teardownError: unknown = null;
    await invoke("native_fullscreen_recording_cancel", {
      preserveDisplayOverride: forRestart,
      preserveWindowOverride: forRestart,
      expectedRecordingId: id,
      confirmTeardown: params.maxDurationMs !== undefined,
    }).catch((err) => {
      teardownError = err;
      console.warn("[clips-recorder] native fullscreen cancel failed:", err);
    });
    if (bubbleCaptureExcluded) {
      await invoke("set_bubble_capture_excluded", { excluded: false }).catch(
        () => {},
      );
      bubbleCaptureExcluded = false;
    }
    if (localOwnsCameraStream) {
      localCameraStream?.getTracks().forEach((track) => track.stop());
    }
    streamCleanups.forEach((cleanup) => cleanup());
    if (forRestart) {
      await invoke("hide_recording_chrome", {
        preserveDisplayOverride: true,
        preserveWindowOverride: true,
      }).catch(() => {});
    } else {
      await endSession();
    }
    if (teardownError !== null && params.maxDurationMs !== undefined) {
      throw new RecordingTeardownUnconfirmedError(teardownError);
    }
    if (!localOnly && id && params.maxDurationMs !== undefined) {
      await removeDiscardedClip(() =>
        cleanupCancelledRemoteRecording(params.serverUrl, id, params.authToken),
      );
    } else if (!localOnly && id) {
      void cleanupCancelledRemoteRecording(
        params.serverUrl,
        id,
        params.authToken,
      ).catch((err) => {
        console.warn(
          "[clips-recorder] cancelled recording cleanup failed:",
          err,
        );
      });
    }
    return {
      displayStream: null,
      audioStream: null,
      transcriptionTornDown: forRestart
        ? (transcriptionTornDown ?? null)
        : null,
    };
  };

  const dispatchNativeStop = <T>(
    command: string,
    args: Record<string, unknown>,
    generation: number,
  ): Promise<T> => {
    const promise = invokeCaptureStop<T>(command, args, generation);
    stopDispatched = true;
    return promise;
  };

  const handle: RecorderHandle = {
    getCaptureInfo: () =>
      captureInfo({
        recordingId: id,
        captureMode: params.captureQuality ?? "normal",
        startedAtMs: startedAt,
        trackReportedFrameRate: null,
        startUncertaintyMs: nativeStartUncertaintyMs,
      }),
    async stop() {
      if (stopPromise) return stopPromise;
      if (stopped) return { recordingId: id, viewUrl: `/r/${id}` };
      stopPromise = (async () => {
        stopped = true;
        console.log("[clips-recorder] native full-screen stop requested");
        if (!localOnly) showFinalizingFeedback();
        await invoke("hide_recording_chrome").catch((err) =>
          console.error(
            "[clips-recorder] immediate hide_recording_chrome after stop failed:",
            err,
          ),
        );
        if (wantsCamera) {
          await invoke("close_bubble").catch((err) =>
            console.error(
              "[clips-recorder] immediate close_bubble after stop failed:",
              err,
            ),
          );
        }
        // The live-session machinery (timer, segment rotator, pause queue,
        // state listeners) is torn down only once the stop command is sent:
        // a stop that fails before that leaves capture running, and a retry
        // needs it intact.
        const teardownLiveSession = () => {
          clearSegmentRotator();
          pauseQueue?.dispose();
          if (tickHandle) {
            clearInterval(tickHandle);
            tickHandle = null;
          }
          stateUnlistens.forEach((u) => u());
          stateUnlistens = [];
          if (pausedAt != null) {
            accumulatedPauseMs += Date.now() - pausedAt;
            pausedAt = null;
          }
        };

        if (localOnly) {
          const durationMs = Math.max(0, Date.now() - startedAt);
          try {
            const savePromise = dispatchNativeStop<NativeFullscreenSaveResult>(
              "native_fullscreen_recording_stop_and_save",
              {
                folderName: localFolderName,
                fileRole:
                  localRecordingMode === "composed" ? "composed" : "desktop",
                expectedRecordingId: id,
              },
              captureGeneration,
            );
            teardownLiveSession();
            const [nativeResult, cameraFiles] = await Promise.all([
              savePromise,
              localCameraExport
                ? localCameraExport.stop(durationMs)
                : Promise.resolve([]),
            ]);
            await invoke("hide_recording_chrome").catch((err) =>
              console.error(
                "[clips-recorder] hide_recording_chrome failed:",
                err,
              ),
            );
            return {
              recordingId: nativeResult.recordingId,
              viewUrl: "",
              localOnly: true,
              localFolder: nativeResult.folderPath,
              localFiles: [nativeResult.file, ...cameraFiles],
            };
          } finally {
            if (bubbleCaptureExcluded) {
              await invoke("set_bubble_capture_excluded", {
                excluded: false,
              }).catch(() => {});
              bubbleCaptureExcluded = false;
            }
            if (localOwnsCameraStream) {
              localCameraStream?.getTracks().forEach((track) => track.stop());
            }
            streamCleanups.forEach((cleanup) => cleanup());
          }
        }

        let uploadResult: NativeFullscreenUploadResult | null = null;
        const viewUrl = `/r/${id}`;

        let signalRecorderFinalized: () => void = () => {};
        const recorderFinalized = new Promise<void>((resolve) => {
          signalRecorderFinalized = resolve;
        });
        const unlistenFinalized = await listen<string>(
          "clips:native-recording-finalized",
          (event) => {
            if (!event.payload || event.payload === id) {
              signalRecorderFinalized();
            }
          },
        );

        const uploadPromise = dispatchNativeStop<NativeFullscreenUploadResult>(
          "native_fullscreen_recording_stop_and_upload",
          {
            serverUrl: params.serverUrl,
            recordingId: id,
            authToken: params.authToken ?? "",
            cookie: params.cookie ?? "",
            uploadMode,
            hasAudio: wantsRecordedAudio,
            hasCamera: wantsCamera,
            expectedRecordingId: id,
          },
          captureGeneration,
        );
        teardownLiveSession();
        uploadPromise.then(signalRecorderFinalized, signalRecorderFinalized);
        try {
          await Promise.race([
            recorderFinalized,
            new Promise<void>((resolve) => window.setTimeout(resolve, 15000)),
          ]);
          unlistenFinalized();

          const capturedTranscript = await transcriptionCapture
            ?.stop()
            .catch((err) => {
              console.warn("[clips-recorder] transcript stop failed:", err);
              return null;
            });
          const transcriptSavePromise = capturedTranscript?.text.trim()
            ? saveRecordingTranscript(
                params.serverUrl,
                id,
                capturedTranscript,
                params.authToken,
              )
            : wantsRecordedAudio
              ? saveTranscriptFailure(NO_SPEECH_TRANSCRIPT_FAILURE)
              : Promise.resolve(true);

          await invoke("hide_recording_chrome").catch((err) =>
            console.error(
              "[clips-recorder] hide_recording_chrome failed:",
              err,
            ),
          );
          try {
            uploadResult = await uploadPromise;
          } catch (err) {
            if (
              (err instanceof Error ? err.message : String(err)).includes(
                "Native recording teardown could not be confirmed",
              )
            ) {
              throw new RecordingTeardownUnconfirmedError(err);
            }
            const savedLocally = nativeCaptureError(err);
            if (savedLocally?.code === "native_take_saved_locally") {
              throw savedLocally;
            }
            if (
              await recoverAcceptedNativeRecordingAfterFinalizeError({
                serverUrl: params.serverUrl,
                recordingId: id,
                authToken: params.authToken,
              })
            ) {
              return { recordingId: id, viewUrl };
            }
            await interruptRecordingUpload(
              params.serverUrl,
              id,
              err instanceof Error ? err.message : String(err),
              params.authToken,
              undefined,
              undefined,
              uploadFailureDiagnostics(err),
            );
            throw err;
          }
          if (uploadResult.verificationPending) {
            scheduleNativeBackupCleanupAfterProcessing({
              serverUrl: params.serverUrl,
              recordingId: id,
              authToken: params.authToken,
            });
          }
          const transcriptSaved = await transcriptSavePromise;
          if (!transcriptSaved && capturedTranscript?.text.trim()) {
            void saveRecordingTranscript(
              params.serverUrl,
              id,
              capturedTranscript,
              params.authToken,
            );
          }

          return {
            recordingId: uploadResult.recordingId,
            viewUrl,
          };
        } finally {
          streamCleanups.forEach((cleanup) => cleanup());
          await clearRecordingState();
        }
      })();
      // A stop that failed before its native command was sent left capture
      // running: let a later stop() try again instead of replaying the error.
      const attempt = stopPromise;
      attempt.catch(() => {
        if (!stopDispatched && stopPromise === attempt) {
          stopPromise = null;
          stopped = false;
        }
      });
      return stopPromise;
    },

    async cancel() {
      if (cancelPromise) return cancelPromise;
      if (discardPromise) {
        cancelPromise = discardPromise.then(endSession);
        return cancelPromise;
      }
      if (stopped) {
        if (!stopPromise || localOnly || !id) return;
        if (params.maxDurationMs === undefined) return;
        cancelPromise = removeStoppedAgentTake(stopPromise);
        return cancelPromise;
      }
      cancelPromise = discardTake(false).then(() => {});
      return cancelPromise;
    },

    async discardForRestart() {
      if (discardPromise) return discardPromise;
      if (cancelPromise) {
        await cancelPromise;
        throw new Error("Recording was already cancelled");
      }
      if (stopped) {
        throw new Error("Recording already finished — nothing to restart");
      }
      discardPromise = discardTake(true);
      return discardPromise;
    },
  };

  pauseQueue = createPauseTransitionQueue({
    apply: (paused) =>
      invoke(
        paused
          ? "native_fullscreen_recording_pause"
          : "native_fullscreen_recording_resume",
      ),
    onRequested(paused) {
      if (paused && pausedAt === null && pauseRequestedAt === null) {
        pauseRequestedAt = Date.now();
      }
      emitState(paused);
    },
    onApplied(paused) {
      if (paused) {
        pausedAt = pauseRequestedAt ?? Date.now();
        pauseRequestedAt = null;
        console.log("[clips-recorder] native pause: pausing transcription");
        void transcriptionCapture?.pause().catch(() => {});
      } else {
        if (pausedAt !== null) {
          accumulatedPauseMs += Date.now() - pausedAt;
        }
        pausedAt = null;
        pauseRequestedAt = null;
        console.log("[clips-recorder] native resume: resuming transcription");
        void transcriptionCapture?.resume().catch(() => {});
      }
      emitState(pauseQueue?.getDesiredPaused() ?? paused);
    },
    onError(err, attemptedPaused) {
      pauseRequestedAt = null;
      emitState(pauseQueue?.getAppliedPaused() ?? pausedAt !== null);
      console.warn(
        `[clips-recorder] native ${attemptedPaused ? "pause" : "resume"} failed:`,
        err,
      );
    },
  });

  const toolbarUnlistens = await Promise.all([
    listen("clips:recorder-pause", () => {
      pauseQueue?.request(true);
    }),
    listen("clips:recorder-resume", () => {
      pauseQueue?.request(false);
    }),
    listen("clips:recorder-toggle-pause", () => {
      pauseQueue?.request(
        !(pauseQueue?.getDesiredPaused() ?? pausedAt !== null),
      );
    }),
    listen("clips:recorder-stop", (event) => {
      if (!recorderStopTargetsRecording(event.payload, id)) return;
      console.log("[clips-recorder] native stop event received");
      handle.stop().catch((err) => {
        console.error("[clips-recorder] native handle.stop() threw:", err);
      });
    }),
    listen(RECORDER_DISCARD_EVENT, () => {
      console.log("[clips-recorder] native discard event received");
      handle.cancel().catch((err) => {
        console.error("[clips-recorder] native handle.cancel() threw:", err);
      });
    }),
    listen("clips:toolbar-ready", () => {
      emit("clips:toolbar-enabled", !stopped).catch(() => {});
      emitRecorderSession(
        localOnly ? null : params.serverUrl,
        id || null,
        localOnly,
        params.micOn,
        params.lookbackEnabled === true,
      );
      emitState();
    }),
  ]);
  stateUnlistens = toolbarUnlistens;
  tickHandle = setInterval(emitState, 500);
  startSegmentRotator();
  emit("clips:toolbar-sync").catch(() => {});
  emit("clips:toolbar-enabled", true).catch(() => {});
  emitRecorderSession(
    localOnly ? null : params.serverUrl,
    id || null,
    localOnly,
    params.micOn,
    params.lookbackEnabled === true,
  );
  emitState();

  if (!localOnly) {
    if (pausedAt != null && transcriptionCapture) {
      console.log(
        "[clips-recorder] native: paused during startup, pausing transcription",
      );
      void (transcriptionCapture as TranscriptionCapture)
        .pause()
        .catch(() => {});
    }
  }

  return captureSuspensionCleanup.release
    ? recorderWithCaptureSuspension(handle, captureSuspensionCleanup.release)
    : handle;
}

function createSyntheticScreenStream(frameRate = CLOUD_CAPTURE_FRAME_RATE): {
  stream: MediaStream;
  cleanup: () => void;
} {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function") {
    throw new Error("Synthetic capture unavailable in this WebView");
  }
  const startedAt = Date.now();
  const draw = () => {
    const elapsed = Math.floor((Date.now() - startedAt) / 1000);
    const hue = (elapsed * 24) % 360;
    ctx.fillStyle = `hsl(${hue}, 70%, 16%)`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(i * 120 - ((elapsed * 8) % 120), 0, 52, canvas.height);
    }
    ctx.fillStyle = "white";
    ctx.font = "700 54px ui-sans-serif, system-ui, -apple-system";
    ctx.fillText("Clips desktop synthetic capture", 64, 112);
    ctx.font = "500 32px ui-sans-serif, system-ui, -apple-system";
    ctx.fillText(`Elapsed ${elapsed.toString().padStart(2, "0")}s`, 64, 170);
    ctx.font = "400 24px ui-sans-serif, system-ui, -apple-system";
    ctx.fillText("Dev synthetic capture is enabled for this session.", 64, 220);
    ctx.fillText(
      'Disable localStorage "clips:dev-synthetic-capture" to record your screen.',
      64,
      258,
    );
  };
  draw();
  const interval = window.setInterval(draw, 250);
  const stream = canvas.captureStream(frameRate);
  return {
    stream,
    cleanup: () => {
      window.clearInterval(interval);
      stream.getTracks().forEach((track) => track.stop());
    },
  };
}

function createSyntheticAudioStream(): {
  stream: MediaStream;
  cleanup: () => void;
} | null {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const dest = ctx.createMediaStreamDestination();
    oscillator.frequency.value = 220;
    gain.gain.value = 0.015;
    oscillator.connect(gain);
    gain.connect(dest);
    oscillator.start();
    return {
      stream: dest.stream,
      cleanup: () => {
        try {
          oscillator.stop();
        } catch {
          // ignore
        }
        dest.stream.getTracks().forEach((track) => track.stop());
        ctx.close().catch(() => {});
      },
    };
  } catch (err) {
    console.warn("[clips-recorder] synthetic audio unavailable:", err);
    return null;
  }
}

function bubbleSizeRatioForName(size: string | null | undefined): number {
  return size === "medium" ? 0.24 : 0.18;
}

/**
 * A start abandoned after its native begin / Rewind start was sent finishes in
 * the background and its take is then stopped and saved. The native and
 * Rewind stop commands finalize whatever session is active, not a specific
 * recording, so a new start must wait until that take's stop command has been
 * sent, or the late stop could end the new recording instead.
 */
let abandonedCaptureSettling: Promise<void> | null = null;
const captureStopListeners = new Set<() => void>();

/**
 * Fences the shared native / Rewind capture session. Each start claims a new
 * generation the moment it sends its begin / Rewind start command; a stop
 * whose start has since been superseded is refused, so a late stop from an
 * abandoned start can never end a newer recording.
 */
let captureSessionGeneration = 0;

function claimCaptureSession(): number {
  captureSessionGeneration += 1;
  return captureSessionGeneration;
}

export class CaptureSessionSupersededError extends Error {
  constructor() {
    super("A newer recording owns the capture session; not stopping it.");
    this.name = "CaptureSessionSupersededError";
  }
}

/** Sends a native / Rewind stop command for the session `generation` owns,
 * and tells a waiting start that the active capture session is being
 * released. */
function invokeCaptureStop<T>(
  command: string,
  args: Record<string, unknown>,
  generation: number,
): Promise<T> {
  if (generation !== captureSessionGeneration) {
    console.warn(
      `[clips-recorder] ${command} skipped: a newer recording owns the capture session`,
    );
    return Promise.reject(new CaptureSessionSupersededError());
  }
  const promise = invoke<T>(command, args);
  for (const listener of [...captureStopListeners]) listener();
  return promise;
}

function nextCaptureStopSent(): { promise: Promise<void>; dispose(): void } {
  let listener: () => void = () => {};
  const promise = new Promise<void>((resolve) => {
    listener = () => resolve();
    captureStopListeners.add(listener);
  });
  return {
    promise,
    dispose: () => {
      captureStopListeners.delete(listener);
    },
  };
}

export class PreviousRecordingStillStoppingError extends Error {
  constructor() {
    super(
      "The previous recording is still being saved. Try again in a moment.",
    );
    this.name = "PreviousRecordingStillStoppingError";
  }
}

/** Set while an abandoned take's stop failed before it was sent: the next
 * start tries that stop again (once per start) before giving up. */
let retryAbandonedStop: (() => Promise<void>) | null = null;

/** Resolves once `stop` has sent its native / Rewind stop command; rejects
 * with PreviousRecordingStillStoppingError when it fails before that. */
async function untilStopSent(
  stopSent: { promise: Promise<void> },
  stop: Promise<unknown>,
): Promise<void> {
  let dispatched = false;
  void stopSent.promise.then(() => {
    dispatched = true;
  });
  await Promise.race([
    stopSent.promise,
    stop.then(
      () => undefined,
      () => {
        if (dispatched) return;
        throw new PreviousRecordingStillStoppingError();
      },
    ),
  ]);
}

/**
 * The one retry path for a native / Rewind stop that failed before its stop
 * command was sent (capture is still running): new starts are blocked, and
 * the next start retries that stop once before giving up. Used for an
 * abandoned start's late stop and for an ordinary stop alike.
 */
function blockStartsUntilStopSent(
  stopTake: () => Promise<unknown>,
): Promise<void> {
  const blocked = Promise.reject(new PreviousRecordingStillStoppingError());
  blocked.catch(() => {});
  abandonedCaptureSettling = blocked;
  retryAbandonedStop = async () => {
    const retrySent = nextCaptureStopSent();
    try {
      const stop = stopTake();
      void stop.catch((stopErr: unknown) =>
        console.warn("[clips-recorder] stop retry failed:", stopErr),
      );
      await untilStopSent(retrySent, stop);
    } finally {
      retrySent.dispose();
    }
    releaseStartBlock(blocked);
  };
  return blocked;
}

function releaseStartBlock(blocked: Promise<void> | null): void {
  if (blocked && abandonedCaptureSettling === blocked) {
    abandonedCaptureSettling = null;
    retryAbandonedStop = null;
  }
}

/** For a native / Rewind recording: if its stop fails before the stop command
 * is sent, block new starts until a retry sends it (see above). */
function withStopRetryBarrier(handle: RecorderHandle): RecorderHandle {
  const stop = handle.stop.bind(handle);
  let block: Promise<void> | null = null;
  handle.stop = async () => {
    const sent = nextCaptureStopSent();
    let dispatched = false;
    // Read through a function: the listener below sets `dispatched`.
    const wasDispatched = () => dispatched;
    void sent.promise.then(() => {
      dispatched = true;
      // Stopped directly after all: lift the block this handle set.
      releaseStartBlock(block);
    });
    try {
      return await stop();
    } catch (err) {
      if (!wasDispatched()) {
        console.error(
          "[clips-recorder] stop failed before it was sent; blocking new starts until a retry sends it",
          err,
        );
        block = blockStartsUntilStopSent(stop);
      }
      throw err;
    } finally {
      sent.dispose();
    }
  };
  return handle;
}

async function waitForAbandonedCapture(signal?: AbortSignal): Promise<void> {
  const settling = abandonedCaptureSettling;
  if (!settling) return;
  console.log(
    "[clips-recorder] waiting for an abandoned start's take to be stopped",
  );
  try {
    await guardRecordingStart(settling, {
      ...(signal ? { signal } : {}),
      timeoutMs: RECORDING_START_TIMEOUT_MS,
    });
  } catch (err) {
    if (err instanceof PreviousRecordingStillStoppingError) {
      const retry = retryAbandonedStop;
      if (!retry) throw err;
      console.warn("[clips-recorder] retrying the abandoned take's stop");
      // Throws PreviousRecordingStillStoppingError again if it still fails.
      await retry();
      return;
    }
    if (!(err instanceof RecordingStartTimeoutError)) throw err;
    // Never start over a take that has not been stopped: a new begin could
    // replace that native session before it is saved. Fail visibly instead;
    // a later retry starts once the old stop has been sent.
    console.error(
      "[clips-recorder] abandoned start's take is still not stopped; refusing to start",
    );
    throw new PreviousRecordingStillStoppingError();
  }
}

const BOUNDED_START_CLEANUP_MS = 20_000;

export async function startRecording(
  params: StartParams,
  preparedAudioCue?: AudioCue,
): Promise<RecorderHandle> {
  const countdownAttemptId = params.countdownAttemptId ?? crypto.randomUUID();
  const recordingParams = { ...params, countdownAttemptId };
  const audioCue = preparedAudioCue ?? createAudioCue();
  try {
    await waitForAbandonedCapture(params.signal);
  } catch (err) {
    audioCue.cleanup();
    throw err;
  }
  const startController = new AbortController();
  let requestedRecordingId: string | null = null;
  let nativeCaptureIdentity: string | null = null;
  let startupAbortStop: {
    recordingId: string;
    promise: Promise<RecorderStopResult>;
  } | null = null;
  const boundedTake = params.maxDurationMs !== undefined;
  // "starting": nothing is captured yet, so a Stop cancels the startup.
  // "capturing": the native begin / Rewind start command has been sent, so
  // capture may already be live even before it is acknowledged. From then on
  // a Stop never cancels capture here: the start is left to finish and the
  // late-resolving handle is stopped and saved (onLateResolve). A start that
  // then fails cleans up on its own failure path.
  let startupState: "starting" | "capturing" = "starting";
  // Read through a function: callbacks change startupState.
  const captureMayBeLive = () => startupState === "capturing";
  let lateStop: Promise<unknown> | null = null;
  let lateHandle: RecorderHandle | null = null;
  const cancelStartup = async () => {
    startController.abort();
    if (!boundedTake && captureMayBeLive()) {
      void emit("clips:countdown-cancel", {
        attemptId: countdownAttemptId,
      }).catch(() => {});
      // Hold the next start until this take's stop command is sent, or the
      // start itself failed (nothing to stop). If the stop fails before it
      // was sent, the session may still be running: the barrier stays closed
      // and the next start retries this stop (see waitForAbandonedCapture).
      const stopSent = nextCaptureStopSent();
      const settling: Promise<void> = startPromise
        .then(
          () => untilStopSent(stopSent, lateStop ?? Promise.resolve()),
          () => undefined,
        )
        .finally(() => stopSent.dispose());
      abandonedCaptureSettling = settling;
      settling.then(
        () => {
          if (abandonedCaptureSettling === settling) {
            abandonedCaptureSettling = null;
          }
        },
        (err: unknown) => {
          if (abandonedCaptureSettling !== settling) return;
          console.error(
            "[clips-recorder] abandoned take's stop failed before it was sent; blocking new starts until a retry sends it",
            err,
          );
          const handle = lateHandle;
          // Without a handle there is nothing to retry: starts stay blocked.
          if (handle) void blockStartsUntilStopSent(() => handle.stop());
        },
      );
      return;
    }
    const captureIdentity = nativeCaptureIdentity;
    const nativeCancel = captureIdentity
      ? invoke("native_fullscreen_recording_cancel", {
          expectedRecordingId: captureIdentity,
          confirmTeardown: boundedTake,
        })
      : Promise.resolve();
    await Promise.all([
      emit("clips:countdown-cancel", {
        attemptId: countdownAttemptId,
      }).catch(() => {}),
      boundedTake ? nativeCancel : nativeCancel.catch(() => {}),
      invoke("hide_recording_chrome").catch(() => {}),
    ]);
    if (boundedTake) {
      await guardRecordingStart(
        startPromise.then(
          () => undefined,
          () => undefined,
        ),
        { timeoutMs: BOUNDED_START_CLEANUP_MS },
      );
    }
  };
  const cleanupFailedCaptureStart = (recordingId: string) => {
    try {
      params.onCaptureStartFailed?.(recordingId);
    } catch (cleanupError) {
      console.error(
        "[clips-recorder] failed to clear context after startup failure:",
        cleanupError,
      );
    } finally {
      forgetRewindClipOrigin(recordingId);
    }
  };
  const startPromise = startRecordingInner(
    {
      ...recordingParams,
      signal: startController.signal,
      onCaptureIdentityAvailable: (captureIdentity) => {
        nativeCaptureIdentity = captureIdentity;
        params.onCaptureIdentityAvailable?.(captureIdentity);
      },
      onCaptureStartAttempted: (recordingId) => {
        startupState = "capturing";
        requestedRecordingId = recordingId;
        params.onCaptureStartAttempted?.(recordingId);
      },
      onCaptureStartRequested: (recordingId, captureIdentity) => {
        startupState = "capturing";
        requestedRecordingId = recordingId;
        if (recordingId) rememberRewindClipOriginForStart(recordingId, params);
        if (captureIdentity === undefined) {
          params.onCaptureStartRequested?.(recordingId);
        } else {
          params.onCaptureStartRequested?.(recordingId, captureIdentity);
        }
      },
      onStartupAbortStop: (recordingId, promise) => {
        startupAbortStop = { recordingId, promise };
        params.onStartupAbortStop?.(recordingId, promise);
      },
    },
    audioCue,
  );
  try {
    const started = await guardRecordingStart(startPromise, {
      signal: recordingParams.signal,
      timeoutMs: RECORDING_START_TIMEOUT_MS,
      onCancel: cancelStartup,
      // Capture has already begun when a start resolves this late: keep what
      // it recorded. Only a confirmed discard deletes a recording.
      onLateResolve: (handle) => {
        lateHandle = handle;
        const settled = boundedTake ? handle.cancel() : handle.stop();
        lateStop = settled;
        void settled.catch((err) => {
          if (requestedRecordingId) {
            cleanupFailedCaptureStart(requestedRecordingId);
          }
          console.warn("[clips-recorder] late start cleanup failed:", err);
        });
      },
    });
    const live = captureMayBeLive() ? withStopRetryBarrier(started) : started;
    return recorderWithRewindOriginLifecycle(live, requestedRecordingId);
  } catch (err) {
    void startPromise.catch(async () => {
      const recordingId = requestedRecordingId;
      if (!recordingId) return;
      if (startupAbortStop?.recordingId === recordingId) {
        const retained = await startupAbortStop.promise.then(
          (result) => result.recordingId === recordingId,
          () => false,
        );
        if (retained) return;
      }
      cleanupFailedCaptureStart(recordingId);
    });
    audioCue.cleanup();
    await boundedCleanup(invoke("hide_recording_chrome"));
    const e = err as { name?: string; message?: string } | null;
    console.error(
      "[clips-recorder] startRecording threw:",
      e?.name,
      e?.message,
      err,
    );
    throw err;
  }
}

export function resolveRestartHandoff(
  params: StartParams,
  wantsScreen: boolean,
  wantsAudio: boolean,
): RestartHandoff {
  const stopStream = (stream: MediaStream | null) =>
    stream?.getTracks().forEach((track) => track.stop());
  const isLive = (stream: MediaStream) =>
    stream.getTracks().length > 0 &&
    stream.getTracks().every((track) => track.readyState === "live");

  let displayStream = params.preAcquiredDisplayStream ?? null;
  let audioStream = params.preAcquiredAudioStream ?? null;

  if (displayStream && !wantsScreen) {
    stopStream(displayStream);
    displayStream = null;
  }
  if (audioStream && (!wantsAudio || !isLive(audioStream))) {
    stopStream(audioStream);
    audioStream = null;
  }

  if (displayStream && !isLive(displayStream)) {
    stopStream(displayStream);
    stopStream(audioStream);
    throw new Error(RESTART_CAPTURE_ENDED_MESSAGE);
  }
  return {
    displayStream,
    audioStream,
    transcriptionTornDown: params.pendingTranscriptionTeardown,
  };
}

async function startRecordingInner(
  params: StartParams,
  audioCue: AudioCue,
): Promise<RecorderHandle> {
  const wantsScreen = params.mode !== "camera";
  const wantsCamera = params.mode !== "screen" && params.cameraOn;
  const wantsAudio = params.micOn;
  const restartHandoff = resolveRestartHandoff(params, wantsScreen, wantsAudio);
  const wantsSystemAudio = shouldRequestSystemAudio(
    wantsScreen,
    params.systemAudioOn,
  );
  const wantsRecordedAudio = wantsAudio || wantsSystemAudio;
  const canTranscribeLocally =
    shouldStartLocalRecordingTranscription(wantsAudio);
  const captureSource = params.source ?? "window";
  const localRecordingMode = params.localRecordingMode ?? "off";
  const captureQuality = params.captureQuality ?? "normal";
  const requestedFrameRate = captureFrameRate(captureQuality);
  console.log("[clips-recorder] startRecording", {
    serverUrl: params.serverUrl,
    mode: params.mode,
    source: captureSource,
    localRecordingMode,
    wantsScreen,
    wantsCamera,
    wantsAudio,
    wantsSystemAudio,
  });

  const nativeFullscreenCapture =
    shouldUseNativeFullscreenRecording(captureSource);
  const nativeWindowCapture = shouldUseNativeWindowRecording(captureSource);
  if (wantsScreen && (nativeFullscreenCapture || nativeWindowCapture)) {
    const rewindRecorder =
      nativeFullscreenCapture &&
      captureQuality === "normal" &&
      params.maxDurationMs === undefined
        ? await tryStartRewindFullscreenRecording(
            params,
            wantsCamera,
            wantsAudio,
            audioCue,
          )
        : null;
    if (rewindRecorder) return rewindRecorder;
    return startNativeFullscreenRecording(
      params,
      wantsCamera,
      wantsAudio,
      audioCue,
    );
  }

  // 1. Acquire streams BEFORE the countdown so recording can start without a
  //    permission prompt in the countdown.
  //
  // CRITICAL: WebKit requires `getDisplayMedia` to be called from a user
  // gesture handler. Dispatch that request first, synchronously. Its native
  // sharing panel owns the user's attention while it is open, so secondary
  // WebKit capture and native Rewind suspension are ordered after this call.
  // This preserves the activation-bound getDisplayMedia call while keeping
  // AppKit's sharing controls from competing with capture-graph setup.
  // `video: false` on the audio getUserMedia is EXPLICIT — WebKit on macOS
  // has been observed to treat `{ audio: ... }` with no `video` key as
  // "caller hasn't expressed a video preference" and renegotiate the
  // page's media session in unpredictable ways.
  if (wantsCamera) {
    console.log(
      "[clips-recorder] acquiring camera in popover (owner for bubble overlay)",
    );
  }
  if (wantsScreen) {
    console.log("[clips-recorder] requesting display media");
  }
  if (wantsAudio) {
    console.log("[clips-recorder] acquiring audioStream (mic only)");
  }
  const streamCleanups: Array<() => void> = [() => audioCue.cleanup()];
  const devSyntheticCapture = shouldUseDevSyntheticCapture();

  const resumedDisplayStream = restartHandoff.displayStream;
  const resumedAudioStream = restartHandoff.audioStream;
  if (resumedDisplayStream || resumedAudioStream) {
    console.log("[clips-recorder] reusing handed-off capture streams", {
      display: Boolean(resumedDisplayStream),
      audio: Boolean(resumedAudioStream),
    });
  }
  const displayStreamPromise: Promise<MediaStream> | null = resumedDisplayStream
    ? Promise.resolve(resumedDisplayStream)
    : wantsScreen
      ? (() => {
          if (!devSyntheticCapture) {
            return navigator.mediaDevices.getDisplayMedia(
              buildDesktopDisplayMediaOptions({
                audio: wantsSystemAudio,
                frameRate: requestedFrameRate,
                maxWidth: CLOUD_CAPTURE_MAX_WIDTH,
                maxHeight: CLOUD_CAPTURE_MAX_HEIGHT,
              }),
            );
          }
          console.warn(
            "[clips-recorder] using opt-in dev synthetic screen capture; remove localStorage clips:dev-synthetic-capture to use the native picker",
          );
          const syntheticDisplay =
            createSyntheticScreenStream(requestedFrameRate);
          streamCleanups.push(syntheticDisplay.cleanup);
          return Promise.resolve(syntheticDisplay.stream);
        })()
      : null;

  const suspensionPromise = deferCaptureUntilDisplaySelection(
    displayStreamPromise,
    () =>
      acquireRewindCaptureSuspension({
        requiresScreen: wantsScreen,
        requiresMicrophone: wantsAudio,
      }),
  );

  const reusedCameraStream =
    wantsCamera && params.preAcquiredCameraStream
      ? params.preAcquiredCameraStream
      : null;
  if (reusedCameraStream) {
    console.log(
      "[clips-recorder] reusing pre-acquired camera stream from popover preview",
    );
  }
  const bubbleCameraStreamPromise: Promise<MediaStream> | null =
    wantsCamera && !reusedCameraStream
      ? deferCaptureUntilDisplaySelection(displayStreamPromise, () =>
          getCameraStreamWithFallback(params.cameraId),
        )
      : null;
  const audioStreamPromise: Promise<MediaStream> | null = resumedAudioStream
    ? Promise.resolve(resumedAudioStream)
    : wantsAudio
      ? deferCaptureUntilDisplaySelection(displayStreamPromise, () =>
          getAudioStreamWithFallback(
            params.micId,
            params.micLabel,
            params.voiceCleanupEnabled,
          ),
        )
      : null;

  const pendingCaptureStreams = new Set<MediaStream>();
  const trackCapturePromise = (
    promise: Promise<MediaStream> | null,
  ): Promise<MediaStream> | null => {
    if (!promise) return null;
    return promise.then((stream) => {
      if (params.signal?.aborted) {
        stopMediaStream(stream);
      } else {
        pendingCaptureStreams.add(stream);
      }
      return stream;
    });
  };
  const trackedDisplayStreamPromise = trackCapturePromise(displayStreamPromise);
  const trackedCameraStreamPromise = trackCapturePromise(
    bubbleCameraStreamPromise,
  );
  const trackedAudioStreamPromise = trackCapturePromise(audioStreamPromise);
  const pendingCaptureAbort = () => {
    pendingCaptureStreams.forEach(stopMediaStream);
    pendingCaptureStreams.clear();
  };
  params.signal?.addEventListener("abort", pendingCaptureAbort, {
    once: true,
  });
  const clearPendingCaptureTracking = () => {
    params.signal?.removeEventListener("abort", pendingCaptureAbort);
    pendingCaptureStreams.clear();
  };
  let captureStartCleaned = false;
  const cleanupUnstartedCapture = () => {
    if (captureStartCleaned) return;
    captureStartCleaned = true;
    pendingCaptureAbort();
    clearPendingCaptureTracking();
    streamCleanups.forEach((cleanup) => cleanup());
  };
  const trackedCapturePromises = [
    trackedDisplayStreamPromise,
    trackedCameraStreamPromise,
    trackedAudioStreamPromise,
  ];

  let captureSuspension: RewindCaptureSuspensionLease;
  try {
    captureSuspension = await guardRecordingStart(suspensionPromise, {
      signal: params.signal,
      onLateResolve: (lease) => {
        if (!lease.leaseId) return;
        void invoke("rewind_capture_suspension_release", {
          leaseId: lease.leaseId,
        }).catch(() => {});
      },
    });
  } catch (err) {
    cleanupUnstartedCapture();
    void Promise.allSettled(
      trackedCapturePromises.map((promise) => Promise.resolve(promise)),
    ).then((streams) => {
      streams.forEach((result) => {
        if (result.status === "fulfilled") stopMediaStream(result.value);
      });
    });
    throw err;
  }
  const releaseCaptureSuspension = captureSuspensionReleaser(captureSuspension);

  try {
    console.log("[clips-recorder] allSettled IN — streams dispatched");
    const settled = await guardRecordingStart(
      Promise.allSettled(
        trackedCapturePromises.map((promise) => Promise.resolve(promise)),
      ),
      { signal: params.signal },
    );
    console.log(
      "[clips-recorder] allSettled OUT — settled statuses:",
      settled.map((s) => s.status),
    );
    const firstRejectionIndex = settled.findIndex(
      (s) => s.status === "rejected",
    );
    const firstRejection =
      firstRejectionIndex >= 0
        ? (settled[firstRejectionIndex] as PromiseRejectedResult)
        : null;
    if (firstRejection) {
      const canUseSyntheticScreen =
        devSyntheticCapture &&
        wantsScreen &&
        displayStreamPromise != null &&
        firstRejectionIndex === 0;
      if (!canUseSyntheticScreen) {
        for (const s of settled) {
          if (s.status === "fulfilled" && s.value) {
            try {
              s.value.getTracks().forEach((t) => t.stop());
            } catch {
              // ignore — best-effort cleanup
            }
          }
        }
        const rejErr = firstRejection.reason;
        console.error(
          "[clips-recorder] stream acquisition failed:",
          (rejErr as { name?: string })?.name,
          (rejErr as { message?: string })?.message,
          rejErr,
        );
        throw firstRejection.reason;
      }
      console.warn(
        "[clips-recorder] continuing with opt-in dev synthetic capture after stream acquisition failed:",
        firstRejection.reason,
      );
    }
    let displayStream =
      settled[0].status === "fulfilled"
        ? (settled[0].value as MediaStream | null)
        : null;
    let freshlyAcquiredCameraStream =
      settled[1].status === "fulfilled"
        ? (settled[1].value as MediaStream | null)
        : null;
    let audioStream =
      settled[2].status === "fulfilled"
        ? (settled[2].value as MediaStream | null)
        : null;
    if (
      firstRejection &&
      firstRejectionIndex === 0 &&
      devSyntheticCapture &&
      wantsScreen &&
      !displayStream
    ) {
      [displayStream, freshlyAcquiredCameraStream, audioStream].forEach((s) =>
        s?.getTracks().forEach((track) => track.stop()),
      );
      const syntheticDisplay = createSyntheticScreenStream(requestedFrameRate);
      displayStream = syntheticDisplay.stream;
      streamCleanups.push(syntheticDisplay.cleanup);
      if (wantsAudio && !audioStream) {
        const syntheticAudio = createSyntheticAudioStream();
        if (syntheticAudio) {
          audioStream = syntheticAudio.stream;
          streamCleanups.push(syntheticAudio.cleanup);
        }
      }
      freshlyAcquiredCameraStream = null;
    }
    const bubbleCameraStream =
      reusedCameraStream ?? freshlyAcquiredCameraStream ?? null;

    if (displayStream) {
      console.log(
        "[clips-recorder] display media acquired",
        displayStream.getTracks().map((t) => t.kind),
      );
    }
    if (bubbleCameraStream) {
      const vtrack = bubbleCameraStream.getVideoTracks()[0];
      console.log("[clips-recorder] camera acquired", {
        label: vtrack?.label,
        readyState: vtrack?.readyState,
        muted: vtrack?.muted,
      });
    }
    if (audioStream) {
      console.log(
        "[clips-recorder] audioStream acquired",
        audioStream.getAudioTracks().map((t) => ({
          label: t.label,
          readyState: t.readyState,
        })),
      );
    }
    if (audioStream && wantsAudio) {
      streamCleanups.push(startBrowserMicLevelEmitter(audioStream));
    }

    await invoke("park_popover_offscreen").catch(() => {});
    emit("clips:popover-visible", false).catch(() => {});
    const captureTitle = await captureTitleForRecording({
      mode: params.mode,
      source: captureSource,
    });
    let transcriptionCapture: TranscriptionCapture | null = null;

    const recordedScreenCameraStream =
      localRecordingMode !== "separate" &&
      params.mode === "screen-camera" &&
      displayStream &&
      bubbleCameraStream
        ? createCameraCompositeStream({
            displayStream,
            cameraStream: bubbleCameraStream,
            bubbleSizeRatio: bubbleSizeRatioForName(
              await invoke<string>("load_bubble_size").catch(() => "small"),
            ),
            cutout: loadCameraCutoutPreference(),
            subscribeCutout: subscribeCameraCutoutPreference,
            frameRate: requestedFrameRate,
          })
        : null;
    if (recordedScreenCameraStream) {
      streamCleanups.push(() => recordedScreenCameraStream.cleanup());
      console.log("[clips-recorder] compositing camera into recorded video");
    }

    const primaryVideo =
      recordedScreenCameraStream?.stream ??
      displayStream ??
      (params.mode === "camera" ? bubbleCameraStream : null);
    if (!primaryVideo) throw new Error("No video stream available");

    const combined = new MediaStream();
    primaryVideo.getVideoTracks().forEach((t) => combined.addTrack(t));
    const recordingAudio = buildRecordingAudio(
      audioStream?.getAudioTracks() ?? [],
      displayStream?.getAudioTracks() ?? [],
    );
    streamCleanups.push(recordingAudio.cleanup);
    recordingAudio.tracks.forEach((t) => combined.addTrack(t));

    const popoverOwnsCamera = bubbleCameraStream === reusedCameraStream;

    if (localRecordingMode !== "off") {
      console.log("[clips-recorder] starting local-only recording", {
        localRecordingMode,
      });
      const targets = localRecordingTargetsForMode({
        localRecordingMode,
        displayStream,
        bubbleCameraStream,
        recordingAudio,
        combined,
      });

      const localExport = await prepareLocalRecordingExport(targets);

      const id = `local-${Date.now().toString(36)}`;
      let startedAt = 0;
      let pausedAt: number | null = null;
      let accumulatedPauseMs = 0;
      let stopped = false;
      let cancelRequestedDuringStartup = false;
      let stateUnlistens: UnlistenFn[] = [];
      let tickHandle: ReturnType<typeof setInterval> | null = null;

      function emitState(paused: boolean) {
        const now = Date.now();
        const pausedNowMs = paused && pausedAt ? now - pausedAt : 0;
        const elapsedMs =
          startedAt > 0
            ? now - startedAt - accumulatedPauseMs - pausedNowMs
            : 0;
        emit("clips:recorder-state", {
          paused,
          elapsedMs,
        }).catch(() => {});
      }

      const toolbarUnlistens = await Promise.all([
        listen("clips:recorder-pause", () => {
          localExport.pause();
          pausedAt = Date.now();
          emitState(true);
        }),
        listen("clips:recorder-resume", () => {
          localExport.resume();
          if (pausedAt) accumulatedPauseMs += Date.now() - pausedAt;
          pausedAt = null;
          emitState(false);
        }),
        listen("clips:recorder-toggle-pause", () => {
          if (pausedAt) {
            localExport.resume();
            accumulatedPauseMs += Date.now() - pausedAt;
            pausedAt = null;
            emitState(false);
          } else {
            localExport.pause();
            pausedAt = Date.now();
            emitState(true);
          }
        }),
        listen("clips:recorder-stop", (event) => {
          if (!recorderStopTargetsRecording(event.payload, id)) return;
          console.log("[clips-recorder] local stop event received");
          if (startedAt === 0) {
            cancelRequestedDuringStartup = true;
            void emit("clips:countdown-cancel", {
              attemptId: params.countdownAttemptId,
            }).catch(() => {});
            return;
          }
          handle.stop().catch((err) => {
            console.error("[clips-recorder] local handle.stop() threw:", err);
          });
        }),
        // Before capture starts there is nothing to lose; once it has, the
        // file on disk may be the only copy and only a confirmed discard
        // removes it.
        listen("clips:recorder-cancel", () => {
          if (startedAt !== 0) return;
          console.log("[clips-recorder] local cancel event received");
          handle.cancel().catch((err) => {
            console.error("[clips-recorder] local handle.cancel() threw:", err);
          });
        }),
        listen(RECORDER_DISCARD_EVENT, () => {
          console.log("[clips-recorder] local discard event received");
          handle.cancel().catch((err) => {
            console.error("[clips-recorder] local handle.cancel() threw:", err);
          });
        }),
        listen("clips:toolbar-ready", () => {
          emit("clips:toolbar-enabled", startedAt > 0 && !stopped).catch(
            () => {},
          );
          emitRecorderSession(null, null, true, params.micOn);
          emitState(pausedAt != null);
        }),
      ]);
      stateUnlistens = toolbarUnlistens;
      emit("clips:toolbar-sync").catch(() => {});

      const detachCombinedStream = () => {
        try {
          combined.getTracks().forEach((track) => combined.removeTrack(track));
        } catch {
          // ignore — best-effort
        }
        for (const target of targets) {
          try {
            target.stream
              .getTracks()
              .forEach((track) => target.stream.removeTrack(track));
          } catch {
            // ignore — best-effort
          }
        }
      };

      const stopOwnedStreams = (keepCaptureStreams = false) => {
        if (!keepCaptureStreams) {
          [displayStream, audioStream].forEach((stream) =>
            stream?.getTracks().forEach((track) => track.stop()),
          );
        }
        streamCleanups.forEach((cleanup) => cleanup());
        if (!popoverOwnsCamera) {
          bubbleCameraStream?.getTracks().forEach((track) => track.stop());
        }
      };

      const hideChrome = async () => {
        await invoke("hide_recording_chrome").catch((err) =>
          console.error(`[clips-recorder] hide_recording_chrome failed:`, err),
        );
      };

      const discardTake = async (
        keepCaptureStreams: boolean,
      ): Promise<RestartHandoff> => {
        const handsOff = keepCaptureStreams && !devSyntheticCapture;
        stopped = true;
        if (tickHandle) clearInterval(tickHandle);
        stateUnlistens.forEach((unlisten) => unlisten());
        stateUnlistens = [];
        await localExport.cancel();
        detachCombinedStream();
        stopOwnedStreams(handsOff);
        await hideChrome();
        return handsOff
          ? { displayStream, audioStream }
          : { displayStream: null, audioStream: null };
      };

      const handle: RecorderHandle = {
        getCaptureInfo: () =>
          captureInfo({
            recordingId: id,
            captureMode: captureQuality,
            startedAtMs: startedAt,
            source: primaryVideo,
          }),
        async stop() {
          if (stopped) {
            return {
              recordingId: id,
              viewUrl: "",
              localOnly: true,
              localFolder: localExport.folderPath,
              localFiles: [],
            };
          }
          stopped = true;
          if (tickHandle) clearInterval(tickHandle);
          stateUnlistens.forEach((unlisten) => unlisten());
          stateUnlistens = [];
          const durationMs = Math.max(
            0,
            Math.round(Date.now() - startedAt - accumulatedPauseMs),
          );
          let files: LocalExportedFile[] = [];
          try {
            files = await localExport.stop(durationMs);
          } finally {
            detachCombinedStream();
            stopOwnedStreams();
            await hideChrome();
          }
          return {
            recordingId: id,
            viewUrl: "",
            localOnly: true,
            localFolder: localExport.folderPath,
            localFiles: files,
          };
        },

        async cancel() {
          if (stopped) return;
          await discardTake(false);
        },

        async discardForRestart() {
          if (stopped) {
            throw new Error("Recording already finished — nothing to restart");
          }
          return discardTake(true);
        },
      };

      try {
        await runRecordingCountdown(
          wantsScreen,
          params.signal,
          undefined,
          params.countdownAttemptId,
        );
        if (cancelRequestedDuringStartup) {
          throw new RecordingStartCancelledError();
        }
        await audioCue.playBeforeCapture();
        throwIfRecordingStartAborted(params.signal);
        if (stopped) throw new RecordingStartCancelledError();
        localExport.start(2_000);
        params.onCaptureStartRequested?.(null);
      } catch (err) {
        if (!stopped) {
          stopped = true;
          stateUnlistens.forEach((unlisten) => unlisten());
          stateUnlistens = [];
          await localExport.cancel().catch(() => {});
          cleanupUnstartedCapture();
          await hideChrome();
        }
        throw err;
      }
      startedAt = Date.now();
      tickHandle = setInterval(() => emitState(pausedAt != null), 500);
      emit("clips:toolbar-enabled", true).catch(() => {});
      emitRecorderSession(null, null, true, params.micOn);
      emitState(false);

      const wrappedHandle = recorderWithCaptureSuspension(
        handle,
        releaseCaptureSuspension,
      );
      clearPendingCaptureTracking();
      return wrappedHandle;
    }

    const uploadPrimaryVideo = createUploadOptimizedVideoStream(
      primaryVideo,
      requestedFrameRate,
    );
    streamCleanups.push(() => uploadPrimaryVideo.cleanup());

    const uploadCombined = new MediaStream();
    uploadPrimaryVideo.stream
      .getVideoTracks()
      .forEach((track) => uploadCombined.addTrack(track));
    recordingAudio.tracks.forEach((track) => uploadCombined.addTrack(track));

    const mimeCandidates = [
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp9,opus",
      "video/webm",
    ];
    const mimeType =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";

    console.log("[clips-recorder] creating recording before countdown");
    console.time("[clips-recorder] createServerRecording duration");
    const createRes = await createServerRecording(
      params.serverUrl,
      wantsCamera,
      recordingAudio.tracks.length > 0,
      captureTitle,
      {
        mimeType: mimeType || "video/webm",
        requestStreaming: true,
        captureMetadata: recordingCaptureMetadata({
          captureMode: captureQuality,
          source: uploadCombined,
        }),
        authToken: params.authToken,
        announceStorageSetup: true,
        signal: params.signal,
      },
    ).finally(() => {
      console.timeEnd("[clips-recorder] createServerRecording duration");
    });
    const { id, uploadMode } = createRes;
    console.log("[clips-recorder] recording row created", { id, uploadMode });
    let nativeTranscriptFailureSaved = false;
    const saveTranscriptFailure = async (
      failureReason: string,
    ): Promise<boolean> => {
      if (!wantsRecordedAudio || nativeTranscriptFailureSaved) return false;
      nativeTranscriptFailureSaved = true;
      return saveRecordingTranscriptFailure(
        params.serverUrl,
        id,
        failureReason,
        params.authToken,
      );
    };

    const recorder = createCloudMediaRecorder(uploadCombined, mimeType);
    let chunkIndex = 0;
    let failed: Error | null = null;
    let backupBytes = 0;
    let backupChunkCount = 0;
    const streamMimeType = mimeType || "video/webm";
    let backupMeta: BrowserRecordingBackupMeta = {
      recordingId: id,
      serverUrl: params.serverUrl.replace(/\/+$/, ""),
      durationMs: 0,
      width: null,
      height: null,
      bytes: 0,
      hasAudio: uploadCombined.getAudioTracks().length > 0,
      hasCamera: wantsCamera,
      savedAt: new Date().toISOString(),
      lastAttemptAt: null,
      lastError: null,
      retryCount: 0,
      chunkCount: 0,
      mimeType: mimeType || "video/webm",
    };
    const persistBackupMeta = async (
      patch: Partial<BrowserRecordingBackupMeta> = {},
    ) => {
      backupMeta = { ...backupMeta, ...patch };
      await putBrowserRecordingBackupMeta(backupMeta);
    };
    let backupFailure: Error | null = null;
    const backupWrites = new Set<Promise<void>>();
    let initialBackupWrite: Promise<void>;
    initialBackupWrite = persistBackupMeta()
      .catch((err) => {
        backupFailure = err instanceof Error ? err : new Error(String(err));
        console.warn("[clips-recorder] local backup metadata failed:", err);
      })
      .finally(() => {
        backupWrites.delete(initialBackupWrite);
      });
    backupWrites.add(initialBackupWrite);

    const backupChunkLocally = (blob: Blob): Promise<void> => {
      const backupIdx = backupChunkCount++;
      backupBytes += blob.size;
      const chunkMimeType = blob.type || streamMimeType;
      let w: Promise<void>;
      w = (async () => {
        try {
          await putBrowserRecordingBackupChunk({
            recordingId: id,
            index: backupIdx,
            blob,
            bytes: blob.size,
            mimeType: chunkMimeType,
            createdAt: new Date().toISOString(),
          });
          await persistBackupMeta({
            bytes: backupBytes,
            chunkCount: backupChunkCount,
            mimeType: chunkMimeType,
          });
        } catch (err) {
          backupFailure = err instanceof Error ? err : new Error(String(err));
          console.warn("[clips-recorder] local chunk backup failed:", err);
        }
      })().finally(() => {
        backupWrites.delete(w);
      });
      backupWrites.add(w);
      return w;
    };
    const inflight = new Set<Promise<void>>();

    let pendingStreamBlobs: Blob[] = [];
    let pendingStreamBytes = 0;
    let streamQueue: Promise<void> = Promise.resolve();

    const queueStreamChunk = (blob: Blob, idx: number) => {
      const url = chunkUrl(params.serverUrl, id, idx, false, {
        mimeType: streamMimeType,
      });
      streamQueue = streamQueue.then(async () => {
        if (failed) return;
        try {
          await uploadChunk(url, blob);
        } catch (err) {
          failed ??= err instanceof Error ? err : new Error(String(err));
        }
      });
    };

    const flushAlignedStreamChunks = () => {
      while (pendingStreamBytes >= STREAM_CHUNK_BYTES) {
        const combined = new Blob(pendingStreamBlobs, { type: streamMimeType });
        const head = combined.slice(0, STREAM_CHUNK_BYTES, streamMimeType);
        const tail = combined.slice(
          STREAM_CHUNK_BYTES,
          combined.size,
          streamMimeType,
        );
        pendingStreamBlobs = tail.size > 0 ? [tail] : [];
        pendingStreamBytes = tail.size;
        queueStreamChunk(head, chunkIndex++);
      }
    };

    recorder.ondataavailable = (ev) => {
      if (!ev.data || ev.data.size === 0) return;

      void backupChunkLocally(ev.data);

      if (uploadMode === "streaming") {
        pendingStreamBlobs.push(ev.data);
        pendingStreamBytes += ev.data.size;
        flushAlignedStreamChunks();
        return;
      }

      const idx = chunkIndex++;
      const chunkMimeType = ev.data.type || mimeType || "video/webm";
      const url = chunkUrl(params.serverUrl, id, idx, false, {
        mimeType: chunkMimeType,
      });
      let p: Promise<void>;
      p = uploadChunk(url, ev.data)
        .catch((err) => {
          failed ??= err instanceof Error ? err : new Error(String(err));
        })
        .finally(() => {
          inflight.delete(p);
        });
      inflight.add(p);
    };

    let startedAt = 0;
    let pausedAt: number | null = null;
    let accumulatedPauseMs = 0;
    let stopped = false;
    let handle: RecorderHandle | null = null;
    let cancelRequestedDuringStartup = false;
    let transcriptionStartupPending = false;
    let stopDuringTranscriptionStartup: Promise<RecorderStopResult> | null =
      null;
    let stateUnlistens: UnlistenFn[] = [];
    let tickHandle: ReturnType<typeof setInterval> | null = null;

    function emitState(paused: boolean) {
      const now = Date.now();
      const pausedNowMs = paused && pausedAt ? now - pausedAt : 0;
      const elapsedMs =
        startedAt > 0 ? now - startedAt - accumulatedPauseMs - pausedNowMs : 0;
      emit("clips:recorder-state", {
        paused,
        elapsedMs,
      }).catch(() => {});
    }

    const toolbarUnlistens = await Promise.all([
      listen("clips:recorder-pause", () => {
        if (recorder.state === "recording") {
          try {
            recorder.pause();
            pausedAt = Date.now();
            emitState(true);
            console.log(
              "[clips-recorder] recorder pause: pausing transcription",
            );
            void transcriptionCapture?.pause().catch(() => {});
          } catch (error) {
            console.warn("[clips-recorder] recorder pause failed", error);
          }
        }
      }),
      listen("clips:recorder-resume", () => {
        if (recorder.state === "paused") {
          try {
            recorder.resume();
            if (pausedAt) accumulatedPauseMs += Date.now() - pausedAt;
            pausedAt = null;
            emitState(false);
            console.log(
              "[clips-recorder] recorder resume: resuming transcription",
            );
            void transcriptionCapture?.resume().catch(() => {});
          } catch (error) {
            console.warn("[clips-recorder] recorder resume failed", error);
          }
        }
      }),
      listen("clips:recorder-toggle-pause", () => {
        if (recorder.state === "recording") {
          try {
            recorder.pause();
            pausedAt = Date.now();
            emitState(true);
            void transcriptionCapture?.pause().catch(() => {});
          } catch (error) {
            console.warn(
              "[clips-recorder] recorder toggle pause failed",
              error,
            );
          }
        } else if (recorder.state === "paused") {
          try {
            recorder.resume();
            if (pausedAt) accumulatedPauseMs += Date.now() - pausedAt;
            pausedAt = null;
            emitState(false);
            void transcriptionCapture?.resume().catch(() => {});
          } catch (error) {
            console.warn(
              "[clips-recorder] recorder toggle resume failed",
              error,
            );
          }
        }
      }),
      listen("clips:recorder-stop", (event) => {
        if (!recorderStopTargetsRecording(event.payload, id)) return;
        console.log("[clips-recorder] stop event received");
        if (!handle) {
          cancelRequestedDuringStartup = true;
          void emit("clips:countdown-cancel", {
            attemptId: params.countdownAttemptId,
          }).catch(() => {});
          return;
        }
        const stopPromise = handle.stop();
        if (transcriptionStartupPending) {
          stopDuringTranscriptionStartup = stopPromise;
        }
        stopPromise.catch((err) => {
          console.error("[clips-recorder] handle.stop() threw:", err);
        });
      }),
      listen("clips:recorder-cancel", () => {
        console.log("[clips-recorder] cancel event received");
        if (!handle) {
          cancelRequestedDuringStartup = true;
          return;
        }
        // Recording: only a confirmed discard deletes it.
        if (startedAt !== 0) return;
        handle.cancel().catch((err) => {
          console.error("[clips-recorder] handle.cancel() threw:", err);
        });
      }),
      listen(RECORDER_DISCARD_EVENT, () => {
        console.log("[clips-recorder] discard event received");
        if (!handle) {
          cancelRequestedDuringStartup = true;
          return;
        }
        handle.cancel().catch((err) => {
          console.error("[clips-recorder] handle.cancel() threw:", err);
        });
      }),
      listen("clips:toolbar-ready", () => {
        emit("clips:toolbar-enabled", startedAt > 0 && !stopped).catch(
          () => {},
        );
        emitRecorderSession(
          params.serverUrl,
          id,
          false,
          params.micOn,
          params.lookbackEnabled === true,
        );
        emitState(pausedAt != null);
      }),
    ]);
    stateUnlistens = toolbarUnlistens;
    emit("clips:toolbar-sync").catch(() => {});

    try {
      await runRecordingCountdown(
        wantsScreen,
        params.signal,
        undefined,
        params.countdownAttemptId,
      );
      if (cancelRequestedDuringStartup) {
        throw new RecordingStartCancelledError();
      }
      await audioCue.playBeforeCapture();
      throwIfRecordingStartAborted(params.signal);
      if (cancelRequestedDuringStartup || stopped) {
        throw new RecordingStartCancelledError();
      }
      recorder.start(LIVE_UPLOAD_CHUNK_MS);
      params.onCaptureStartRequested?.(id);
    } catch (err) {
      stateUnlistens.forEach((unlisten) => unlisten());
      stateUnlistens = [];
      if (!stopped) {
        const cancelled =
          cancelRequestedDuringStartup ||
          params.signal?.aborted === true ||
          isCountdownCancelledError(err);
        await abortRecordingUpload(
          params.serverUrl,
          id,
          cancelled
            ? "Recording cancelled during startup"
            : err instanceof Error
              ? err.message
              : String(err),
          cancelled ? "user_cancelled" : "upload_failed",
          undefined,
          undefined,
          params.authToken,
        );
      }
      throw err;
    }
    startedAt = Date.now();
    tickHandle = setInterval(() => emitState(pausedAt != null), 500);
    emit("clips:toolbar-enabled", true).catch(() => {});
    emitRecorderSession(
      params.serverUrl,
      id,
      false,
      params.micOn,
      params.lookbackEnabled === true,
    );
    emitState(false);

    const performStop = async (): Promise<RecorderStopResult> => {
      if (stopped) return { recordingId: id, viewUrl: `/r/${id}` };
      stopped = true;
      let stoppedAt = 0;
      const viewUrl = `/r/${id}`;
      const absoluteViewUrl = `${params.serverUrl.replace(/\/+$/, "")}${viewUrl}`;
      console.log("[clips-recorder] stop requested");
      showFinalizingFeedback();
      if (tickHandle) clearInterval(tickHandle);
      stateUnlistens.forEach((u) => u());
      stateUnlistens = [];

      const recorderStopped = new Promise<void>((resolve) => {
        if (recorder.state === "inactive") {
          stoppedAt = Date.now();
          resolve();
          return;
        }
        recorder.addEventListener(
          "stop",
          () => {
            stoppedAt = Date.now();
            resolve();
          },
          { once: true },
        );
        try {
          if (recorder.state === "paused") {
            recorder.resume();
            if (pausedAt) accumulatedPauseMs += Date.now() - pausedAt;
            pausedAt = null;
          }
        } catch {
          // ignore
        }
        try {
          recorder.requestData();
        } catch {
          // ignore
        }
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      });
      const recorderStopTimedOut = await Promise.race([
        recorderStopped.then(() => false),
        wait(MEDIA_RECORDER_STOP_TIMEOUT_MS).then(() => true),
      ]);
      if (recorderStopTimedOut) {
        stoppedAt = Date.now();
        failed ??= new Error(
          "The recorder did not finish stopping. Your local backup was kept so you can retry or download it from Clips.",
        );
        void transcriptionCapture?.cancel().catch((err) => {
          console.warn(
            "[clips-recorder] transcription cancel after stop timeout failed:",
            err,
          );
        });
      }

      const videoSettings = uploadPrimaryVideo.stream
        .getVideoTracks()[0]
        ?.getSettings();
      const displaySettings = displayStream?.getVideoTracks()[0]?.getSettings();
      const durationMs = Math.max(
        0,
        Math.round(stoppedAt - startedAt - accumulatedPauseMs),
      );
      const width =
        typeof videoSettings?.width === "number"
          ? videoSettings.width
          : typeof displaySettings?.width === "number"
            ? displaySettings.width
            : null;
      const height =
        typeof videoSettings?.height === "number"
          ? videoSettings.height
          : typeof displaySettings?.height === "number"
            ? displaySettings.height
            : null;
      const finalMimeType = mimeType || backupMeta.mimeType || "video/webm";
      try {
        await persistBackupMeta({
          durationMs,
          width,
          height,
          bytes: backupBytes,
          hasAudio: uploadCombined.getAudioTracks().length > 0,
          hasCamera: wantsCamera,
          chunkCount: backupChunkCount,
          mimeType: finalMimeType,
          lastError: null,
        });
      } catch (err) {
        backupFailure = err instanceof Error ? err : new Error(String(err));
        console.warn(
          "[clips-recorder] local backup final metadata failed:",
          err,
        );
      }

      if (!recorderStopTimedOut) {
        const capturedTranscript = await transcriptionCapture
          ?.stop()
          .catch((err) => {
            console.warn("[clips-recorder] transcript stop failed:", err);
            return null;
          });
        if (capturedTranscript?.text.trim()) {
          await saveRecordingTranscript(
            params.serverUrl,
            id,
            capturedTranscript,
            params.authToken,
          );
        } else if (wantsRecordedAudio) {
          await saveTranscriptFailure(NO_SPEECH_TRANSCRIPT_FAILURE);
        }
      }
      if (popoverOwnsCamera) {
        console.log("[clips-recorder] releasing popover camera");
        emit("clips:release-camera").catch(() => {});
      }

      recorder.ondataavailable = null;
      try {
        uploadCombined
          .getTracks()
          .forEach((t) => uploadCombined.removeTrack(t));
        combined.getTracks().forEach((t) => combined.removeTrack(t));
      } catch {
        // ignore — best-effort
      }

      [displayStream, audioStream].forEach((s) =>
        s?.getTracks().forEach((t) => t.stop()),
      );
      streamCleanups.forEach((cleanup) => cleanup());
      if (!popoverOwnsCamera) {
        bubbleCameraStream?.getTracks().forEach((t) => t.stop());
      }

      console.log("[clips-recorder] hiding recording chrome");
      await invoke("hide_recording_chrome").catch((err) =>
        console.error(`[clips-recorder] hide_recording_chrome failed:`, err),
      );

      const pending = Array.from(inflight);
      if (uploadMode === "streaming") {
        await streamQueue;
      } else {
        await Promise.allSettled(pending);
      }
      inflight.clear();
      if (failed) {
        try {
          await Promise.allSettled([...backupWrites]);
          console.error("[clips-recorder] chunk upload failed:", failed);
          await markBrowserRecordingBackupError(id, failed.message).catch(
            () => {},
          );
          await interruptRecordingUpload(
            params.serverUrl,
            id,
            failed.message,
            params.authToken,
            undefined,
            undefined,
            uploadFailureDiagnostics(failed),
          );
        } finally {
          await clearRecordingState();
          await publishFinalizingResult({
            recordingId: id,
            viewUrl: absoluteViewUrl,
            ok: false,
            error: failed.message,
          });
        }
        throw failed;
      }

      const finalBody =
        uploadMode === "streaming"
          ? new Blob(pendingStreamBlobs, { type: finalMimeType })
          : new Blob([], { type: finalMimeType });
      pendingStreamBlobs = [];
      pendingStreamBytes = 0;

      const finalizeUrl = chunkUrl(params.serverUrl, id, chunkIndex, true, {
        mimeType: finalMimeType,
        durationMs: String(durationMs),
        ...(width ? { width: String(width) } : {}),
        ...(height ? { height: String(height) } : {}),
        hasAudio: backupMeta.hasAudio ? "1" : "0",
        hasCamera: wantsCamera ? "1" : "0",
        captureMetadata: JSON.stringify(
          recordingCaptureMetadata({
            captureMode: captureQuality,
            source: uploadCombined,
            width,
            height,
            startedAtMs: startedAt,
            startUncertaintyMs: 5,
            startClockSource: "recorder-start-call",
          }),
        ),
      });
      console.log("[clips-recorder] finalize POST", finalizeUrl, {
        chunksSent: chunkIndex,
        inflightAtFinalize: pending.length,
        finalBodyBytes: finalBody.size,
        uploadMode,
        anyFailed: !!failed,
      });
      try {
        const result = await finalizeAfterDurableBackup({
          ensureBackupDurable: async () => {
            await Promise.all([...backupWrites]);
            if (backupFailure) throw backupFailure;
            await persistBackupMeta({
              durationMs,
              width,
              height,
              bytes: backupBytes,
              hasAudio: uploadCombined.getAudioTracks().length > 0,
              hasCamera: wantsCamera,
              chunkCount: backupChunkCount,
              mimeType: finalMimeType,
              lastError: null,
            });
          },
          attemptFinalize: async () => {
            try {
              const finalRes = await fetch(finalizeUrl, {
                method: "POST",
                headers: { "Content-Type": "application/octet-stream" },
                credentials: "include",
                body: finalBody,
                signal: AbortSignal.timeout(FINALIZE_UPLOAD_TIMEOUT_MS),
              });
              const bodyText = await finalRes.text().catch(() => "");
              const responseError = classifyUploadResponseError({
                contentType: finalRes.headers.get("content-type"),
                body: bodyText,
                status: finalRes.status,
                stage: "chunk_upload",
              });
              console.log(
                "[clips-recorder] finalize response:",
                finalRes.status,
                responseError.isHtml ? "HTML error response" : "received",
              );
              if (!finalRes.ok || responseError.isHtml) {
                throw Object.assign(
                  new Error(
                    responseError.isHtml
                      ? `Chunk upload returned an HTML error response (${finalRes.status}).`
                      : responseError.errorCode ===
                          "video_storage_status_unavailable"
                        ? desktopRecoveryCopy.storageStatusUnavailable
                        : `Finalize failed (${finalRes.status}): ${responseError.responseText?.slice(0, 200) ?? ""}`,
                  ),
                  {
                    status: responseError.status,
                    failureCode: responseError.failureCode,
                    failureStage: responseError.failureStage,
                  },
                );
              }
              const receipt = parseFinalizeReceipt(bodyText);
              const receiptStatus = verifyFinalizeReceipt(receipt, {
                bytes: backupBytes,
                durationMs,
              });
              if (receiptStatus === "processing") {
                scheduleBrowserBackupCleanupAfterProcessing({
                  serverUrl: params.serverUrl,
                  recordingId: id,
                  authToken: params.authToken,
                });
                return { recordingId: id, viewUrl };
              }
            } catch (err) {
              console.error("[clips-recorder] finalize fetch failed:", err);
              const error = err instanceof Error ? err : new Error(String(err));
              if (
                await recoverAcceptedRecordingAfterFinalizeError({
                  serverUrl: params.serverUrl,
                  recordingId: id,
                  authToken: params.authToken,
                })
              ) {
                return { recordingId: id, viewUrl };
              }
              await markBrowserRecordingBackupError(id, error.message).catch(
                () => {},
              );
              await interruptRecordingUpload(
                params.serverUrl,
                id,
                error.message,
                params.authToken,
                undefined,
                undefined,
                uploadFailureDiagnostics(error),
              );
              throw error;
            }
            await deleteBrowserRecordingBackup(id).catch((err) => {
              console.warn(
                "[clips-recorder] local backup cleanup failed:",
                err,
              );
            });

            return { recordingId: id, viewUrl };
          },
          releaseGuard: clearRecordingState,
        });
        await publishFinalizingResult({
          recordingId: id,
          viewUrl: absoluteViewUrl,
          ok: true,
        });
        return result;
      } catch (err) {
        await publishFinalizingResult({
          recordingId: id,
          viewUrl: absoluteViewUrl,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
        throw err;
      }
    };

    const discardTake = async (
      keepCaptureStreams: boolean,
    ): Promise<RestartHandoff> => {
      const handsOff = keepCaptureStreams && !devSyntheticCapture;
      stopped = true;
      if (tickHandle) clearInterval(tickHandle);
      stateUnlistens.forEach((u) => u());
      stateUnlistens = [];
      const transcriptionTornDown = transcriptionCapture
        ?.cancel()
        .catch((err) => {
          console.warn("[clips-recorder] transcription cancel failed:", err);
        });
      recorder.ondataavailable = null;
      try {
        if (recorder.state !== "inactive") recorder.stop();
        // coercion-ok: the take is already discarded — a MediaRecorder that refuses to stop has nothing left to report
      } catch {
        // ignore
      }
      try {
        uploadCombined
          .getTracks()
          .forEach((t) => uploadCombined.removeTrack(t));
        combined.getTracks().forEach((t) => combined.removeTrack(t));
        // coercion-ok: detaching tracks is bookkeeping; the streams below are stopped or handed over either way
      } catch {
        // ignore
      }
      if (!handsOff) {
        [displayStream, audioStream].forEach((s) =>
          s?.getTracks().forEach((t) => t.stop()),
        );
      }
      streamCleanups.forEach((cleanup) => cleanup());
      if (!popoverOwnsCamera) {
        bubbleCameraStream?.getTracks().forEach((t) => t.stop());
      }
      inflight.clear();
      await invoke("hide_recording_chrome").catch(() => {});
      if (id) {
        void cleanupCancelledRemoteRecording(
          params.serverUrl,
          id,
          params.authToken,
        ).catch((err) => {
          console.warn("[clips-recorder] abort failed (non-fatal):", err);
        });
      }
      await deleteBrowserRecordingBackup(id).catch((err) => {
        console.warn("[clips-recorder] local backup cleanup failed:", err);
      });
      const handedTranscriptionTeardown = keepCaptureStreams
        ? (transcriptionTornDown ?? null)
        : null;
      return handsOff
        ? {
            displayStream,
            audioStream,
            transcriptionTornDown: handedTranscriptionTeardown,
          }
        : {
            displayStream: null,
            audioStream: null,
            transcriptionTornDown: handedTranscriptionTeardown,
          };
    };

    handle = {
      getCaptureInfo: () =>
        captureInfo({
          recordingId: id,
          captureMode: captureQuality,
          startedAtMs: startedAt,
          source: combined,
        }),
      stop: singleFlight(performStop),

      async cancel() {
        if (stopped) return;
        await discardTake(false);
      },

      async discardForRestart() {
        if (stopped) {
          throw new Error("Recording already finished — nothing to restart");
        }
        return discardTake(true);
      },
    };

    // Capture has begun by now, so an aborted startup (a timeout, a closed
    // window) stops and keeps the take. Only a confirmed discard deletes it.
    const cancelOnStartupAbort = () => {
      const stopPromise = handle?.stop();
      if (stopPromise) {
        params.onStartupAbortStop?.(id, stopPromise);
      }
      void stopPromise?.catch((err) => {
        console.error("[clips-recorder] startup cancellation failed:", err);
      });
    };
    params.signal?.addEventListener("abort", cancelOnStartupAbort, {
      once: true,
    });
    try {
      transcriptionStartupPending = true;
      if (canTranscribeLocally) await restartHandoff.transcriptionTornDown;
      throwIfRecordingStartAborted(params.signal);
      if (stopped && !stopDuringTranscriptionStartup) {
        throw new RecordingStartCancelledError();
      }

      transcriptionCapture =
        !stopped && canTranscribeLocally
          ? await startTranscriptionCapture(
              {
                deviceId: params.micId,
                label: params.micLabel,
              },
              wantsSystemAudio,
            )
          : null;
      if (stopped || params.signal?.aborted) {
        await transcriptionCapture?.cancel().catch((err) => {
          console.warn(
            "[clips-recorder] late transcription startup cleanup failed:",
            err,
          );
        });
        transcriptionCapture = null;
        throwIfRecordingStartAborted(params.signal);
        if (!stopDuringTranscriptionStartup) {
          throw new RecordingStartCancelledError();
        }
      }
      if (pausedAt != null && transcriptionCapture) {
        console.log(
          "[clips-recorder] recorder: paused during startup, pausing transcription",
        );
        void transcriptionCapture.pause().catch(() => {});
      } else if (
        canTranscribeLocally &&
        !transcriptionCapture &&
        shouldSaveLocalTranscriptionStartupFailure()
      ) {
        void saveTranscriptFailure(TRANSCRIPTION_START_FAILURE);
      }
    } finally {
      transcriptionStartupPending = false;
      params.signal?.removeEventListener("abort", cancelOnStartupAbort);
    }

    const wrappedHandle = recorderWithCaptureSuspension(
      handle,
      releaseCaptureSuspension,
    );
    clearPendingCaptureTracking();
    return wrappedHandle;
  } catch (err) {
    cleanupUnstartedCapture();
    await releaseCaptureSuspension();
    throw err;
  }
}
