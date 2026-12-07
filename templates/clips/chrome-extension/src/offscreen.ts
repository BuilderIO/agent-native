import {
  chooseFallbackAudioInput,
  enumerateAudioInputDevices,
  isLikelyPhoneMicLabel,
  type AudioInputFallback,
} from "@shared/media-device-selection";
import { scheduleReadyChime } from "@shared/recording-audio";
import {
  captureFrameRate,
  trackReportedCaptureFrameRate,
  screenCaptureDisplayOptions,
  type CaptureQuality,
  type ScreenCaptureSurface,
} from "@shared/recording-capture";
import {
  chunkUploadUrl,
  pickMimeType,
  type UploadMode,
} from "@shared/recording-core";
import { MAX_UPLOAD_BYTES } from "@shared/upload-limits";

import { waitForAcceptedRecordingAfterFinalizeError } from "./finalize-recovery";
import {
  MediaPermissionRequiredError,
  requireMediaPermission,
} from "./media-permission";
import {
  createNativeTranscriptionCapture,
  type NativeTranscriptionCapture,
} from "./native-transcription";
import {
  PAGE_TRACK_PORT_NAME,
  PageTrack,
  type PageTrackCapture,
} from "./page-track";
import { CANCEL_STOP_TIMEOUT_MS, stopRecorderWithin } from "./recorder-stop";
import {
  createRecordingDurationState,
  parseClipDurationLimitMs,
  pauseRecordingDuration,
  reachedClipDurationLimit,
  resumeRecordingDuration,
  startRecordingDuration,
  type RecordingDurationState,
} from "./recording-duration";
import { captureExtensionError, initExtensionSentry } from "./sentry";

initExtensionSentry("offscreen");

const STORAGE_SETUP_REQUIRED_MESSAGE =
  "Use Builder.io storage (free tier storage + AI) or S3-compatible storage to finish saving this clip.";
const STORAGE_SETUP_FAILURE_RE =
  /video storage is not connected|no video storage configured|file upload provider|storage provider|(?:connect|use) builder|s3-compatible/i;
const CHUNK_UPLOAD_MAX_ATTEMPTS = 3;
const CHUNK_UPLOAD_TIMEOUT_MS = 60_000;
const FINAL_CHUNK_UPLOAD_TIMEOUT_MS = 180_000;
const PREPARED_CAPTURE_TTL_MS = 120_000;
const PREPARED_CAPTURE_RELEASED =
  "The prepared capture was released before its recorder was set up.";
const RETRYABLE_CHUNK_UPLOAD_STATUSES = new Set([
  408, 425, 429, 500, 502, 503, 504,
]);

function isStorageSetupFailureMessage(message: string | null | undefined) {
  return STORAGE_SETUP_FAILURE_RE.test(message ?? "");
}

function isRetryableChunkUploadStatus(status: number): boolean {
  return RETRYABLE_CHUNK_UPLOAD_STATUSES.has(status);
}

function retryDelayMs(attempt: number): number {
  return attempt === 1 ? 500 : 1500;
}

function waitForRetry(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function copyTextToClipboard(
  message: CopyTextMessage,
): Promise<{ ok: boolean }> {
  const text = message.text.trim();
  if (!text) throw new Error("Missing text to copy.");

  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return { ok: true };
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    if (!document.execCommand("copy")) {
      throw new Error("Clipboard copy was rejected.");
    }
    return { ok: true };
  } finally {
    textarea.remove();
  }
}

function isFinalUploadRecoveryCandidate(error: Error): boolean {
  const tagged = error as {
    finalUploadRecoveryAttempted?: boolean;
    finalUpload?: boolean;
    status?: number;
    storageSetupRequired?: boolean;
  };
  if (!tagged.finalUpload || tagged.storageSetupRequired) return false;
  if (tagged.finalUploadRecoveryAttempted) return false;
  if (tagged.status === 413) return false;
  return !/too large|exceeds.*limit|chunk too large/i.test(error.message);
}

type CaptureMode = "screen" | "camera";

type AcquireMessage = {
  type: "CLIPS_OFFSCREEN_ACQUIRE";
  sessionId: string;
  mode: CaptureMode;
  surface: "browser" | "window" | "monitor";
  includeMicrophone: boolean;
  includeCamera: boolean;
  captureQuality?: CaptureQuality;
  videoDeviceId?: string;
  audioDeviceId?: string;
};

type BeginMessage = {
  type: "CLIPS_OFFSCREEN_BEGIN";
  sessionId: string;
  recordingId: string;
  uploadUrl: string;
  uploadMode?: UploadMode;
  maxClipDurationMs?: number | null;
  hasCamera?: boolean;
  startDelayMs?: number;
  deferStart?: boolean;
  maxDurationMs?: number;
  authToken?: string;
  transcriptUrl?: string;
  pageTrack?: { tabId: number; tracksUrl: string };
};

type SimpleMessage = {
  type:
    | "CLIPS_OFFSCREEN_PAUSE"
    | "CLIPS_OFFSCREEN_RESUME"
    | "CLIPS_OFFSCREEN_STOP"
    | "CLIPS_OFFSCREEN_CANCEL"
    | "CLIPS_OFFSCREEN_RESTART"
    | "CLIPS_OFFSCREEN_START_NOW";
  sessionId: string;
  failureCode?: "user_cancelled";
  reason?: string;
};

type CopyTextMessage = {
  type: "CLIPS_OFFSCREEN_COPY_TEXT";
  text: string;
};

type StatusName = "recording" | "paused" | "uploading" | "complete" | "error";

type UploadResult = {
  ok?: boolean;
  id?: string;
  recordingId?: string;
  videoUrl?: string;
  status?: string;
  finalized?: boolean;
  recoveredAfterFinalizeError?: boolean;
  waitingForStorage?: boolean;
  storageSetupRequired?: boolean;
  error?: string;
  nativeTranscript?: string;
  nativeTranscriptFailure?: string;
};

type PreparedStreams = {
  sessionId: string;
  mode: CaptureMode;
  captureQuality: CaptureQuality;
  displayStream: MediaStream | null;
  micStream: MediaStream | null;
  cameraStream: MediaStream | null;
  width: number;
  height: number;
  endedListener: (() => void) | null;
  endedTrack: MediaStreamTrack | null;
};

type ActiveRecording = {
  sessionId: string;
  recordingId: string;
  uploadUrl: string;
  uploadMode: UploadMode;
  authToken: string | null;
  transcriptUrl: string | null;
  mode: CaptureMode;
  captureQuality: CaptureQuality;
  requestedFrameRate: number;
  trackReportedFrameRate: number | null;
  startedAtMs: number;
  duration: RecordingDurationState;
  mimeType: string;
  recorder: MediaRecorder;
  outputStream: MediaStream;
  sourceStreams: MediaStream[];
  audioContext: AudioContext | null;
  cleanupAudio: () => void;
  chunkIndex: number;
  uploadChain: Promise<void>;
  uploadPromises: Promise<unknown>[];
  uploadFailure: Error | null;
  recordedBlobs: Blob[];
  recordedBytes: number;
  localBufferOverflow: boolean;
  pendingStreamBlobs: Blob[];
  pendingStreamBytes: number;
  cancelled: boolean;
  cleanedUp: boolean;
  restarting: boolean;
  startTimer: ReturnType<typeof setTimeout> | null;
  awaitingStartNow: boolean;
  maxClipDurationMs: number | null;
  limitTimer: ReturnType<typeof setInterval> | null;
  maxDurationTimer: ReturnType<typeof setTimeout> | null;
  maxDurationMs: number | null;
  stopCompositor: (() => void) | null;
  displaySource: MediaStream | null;
  cameraSource: MediaStream | null;
  micSource: MediaStream | null;
  dimensions: { width: number; height: number };
  hasAudio: boolean;
  hasCamera: boolean;
  nativeTranscription: NativeTranscriptionCapture;
  nativeTranscript: string;
  nativeTranscriptFailure: string | null;
  nativeTranscriptSaved: boolean;
  pageTrack: PageTrack | null;
  pageTrackTabId: number | null;
  stopped: Promise<UploadResult>;
  resolveStopped: (result: UploadResult) => void;
  rejectStopped: (error: Error) => void;
};

const GCS_CHUNK_ALIGN_BYTES = 256 * 1024;
const STREAM_CHUNK_BYTES = 15 * GCS_CHUNK_ALIGN_BYTES;
const UPLOAD_SLICE_BYTES = 3 * 1024 * 1024;

const MAX_LOCAL_BUFFER_BYTES = MAX_UPLOAD_BYTES;
const MIN_LOCAL_SAVE_BYTES = 2 * 1024 * 1024;

let prepared: PreparedStreams | null = null;
let preparedExpiryTimer: ReturnType<typeof setTimeout> | null = null;
let activeRecording: ActiveRecording | null = null;
const pendingSaveUrls = new Set<string>();

function releasePendingSaveUrls(): void {
  for (const url of pendingSaveUrls) URL.revokeObjectURL(url);
  pendingSaveUrls.clear();
}

function reportStatus(
  sessionId: string,
  status: StatusName,
  extra: Record<string, unknown> = {},
): void {
  void chrome.runtime.sendMessage({
    type: "CLIPS_NATIVE_STATUS",
    sessionId,
    status,
    ...extra,
  });
}

function waitForMetadata(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("error", onError);
    };
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("Could not load capture preview."));
    };
    video.addEventListener("loadedmetadata", onLoaded, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}

async function streamDimensions(
  stream: MediaStream,
): Promise<{ width: number; height: number }> {
  const track = stream.getVideoTracks()[0];
  const settings = track?.getSettings?.();
  if (settings?.width && settings?.height) {
    return { width: settings.width, height: settings.height };
  }
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = stream;
  await waitForMetadata(video).catch(() => undefined);
  return {
    width: video.videoWidth || 1280,
    height: video.videoHeight || 720,
  };
}

export function displayConstraints(
  surface: ScreenCaptureSurface,
  wantsMic: boolean,
  captureQuality: CaptureQuality = "normal",
): MediaStreamConstraints {
  return screenCaptureDisplayOptions(
    surface,
    wantsMic,
    undefined,
    captureQuality,
  ) as MediaStreamConstraints;
}

async function readDeviceIds(overrides?: {
  video?: string;
  audio?: string;
}): Promise<{ video: string; audio: string }> {
  try {
    const v = await chrome.storage.sync.get(["videoDeviceId", "audioDeviceId"]);
    return {
      video:
        typeof overrides?.video === "string"
          ? overrides.video
          : typeof v.videoDeviceId === "string"
            ? v.videoDeviceId
            : "",
      audio:
        typeof overrides?.audio === "string"
          ? overrides.audio
          : typeof v.audioDeviceId === "string"
            ? v.audioDeviceId
            : "",
    };
  } catch {
    return {
      video: typeof overrides?.video === "string" ? overrides.video : "",
      audio: typeof overrides?.audio === "string" ? overrides.audio : "",
    };
  }
}

async function lookupAudioDeviceLabel(deviceId: string): Promise<string> {
  if (!deviceId) return "";
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return (
      devices.find(
        (device) =>
          device.kind === "audioinput" && device.deviceId === deviceId,
      )?.label ?? ""
    );
  } catch {
    return "";
  }
}

function cameraConstraints(
  deviceId: string,
  captureQuality: CaptureQuality = "normal",
): MediaTrackConstraints {
  const frameRate = captureFrameRate(captureQuality);
  const base: MediaTrackConstraints = {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: {
      ideal: frameRate,
      max: frameRate,
    },
  };
  if (deviceId) base.deviceId = { exact: deviceId };
  else base.facingMode = "user";
  return base;
}

async function getCameraStream(
  deviceId: string,
  captureQuality: CaptureQuality = "normal",
): Promise<MediaStream> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: cameraConstraints(deviceId, captureQuality),
      audio: false,
    });
    warnIfTrackDeviceMismatch("camera", deviceId, stream.getVideoTracks()[0]);
    return stream;
  } catch (error) {
    if (!deviceId || !isDeviceUnavailableError(error)) throw error;

    captureExtensionError(
      new Error("Selected Clips camera was unavailable; using default camera."),
      {
        tags: { surface: "offscreen", mechanism: "camera-device-fallback" },
        extra: {
          requestedDeviceId: deviceId,
          originalError:
            error instanceof Error
              ? { name: error.name, message: error.message }
              : String(error),
        },
      },
    );

    return navigator.mediaDevices.getUserMedia({
      video: cameraConstraints("", captureQuality),
      audio: false,
    });
  }
}

async function chooseFallbackMicDevice(
  requestedLabel: string,
  avoidDeviceIds: string[] = [],
): Promise<AudioInputFallback | null> {
  try {
    return chooseFallbackAudioInput(await enumerateAudioInputDevices(), {
      savedLabel: requestedLabel,
      avoidDeviceIds,
    });
  } catch {
    return null;
  }
}

function voiceFocusedAudioConstraints(
  deviceId: string,
  _deviceLabel = "",
): MediaTrackConstraints {
  const audio: MediaTrackConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1,
  };
  if (deviceId) audio.deviceId = { exact: deviceId };
  return audio;
}

function isDeviceUnavailableError(error: unknown): boolean {
  const name =
    error && typeof error === "object" && "name" in error
      ? String((error as { name?: unknown }).name)
      : "";
  return (
    name === "OverconstrainedError" ||
    name === "NotFoundError" ||
    name === "DevicesNotFoundError"
  );
}

function micLabelDiagnostic(label: string | null | undefined): string {
  const value = label?.trim();
  if (!value) return "empty";
  if (isLikelyPhoneMicLabel(value)) return "phone-like";
  if (/\b(?:macbook|built[- ]?in|internal microphone)\b/i.test(value)) {
    return "built-in";
  }
  return "redacted";
}

async function getMicStream(
  deviceId: string,
  deviceLabel = "",
): Promise<MediaStream> {
  const requestedDeviceId = deviceId;
  const requestedDeviceLabel = deviceLabel;
  const audio = voiceFocusedAudioConstraints(
    requestedDeviceId,
    requestedDeviceLabel,
  );
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio,
      video: false,
    });
    return await correctMicStreamIfNeeded(
      stream,
      requestedDeviceId,
      requestedDeviceLabel,
    );
  } catch (error) {
    if (!requestedDeviceId || !isDeviceUnavailableError(error)) throw error;

    captureExtensionError(
      new Error(
        "Selected Clips microphone was unavailable; retrying an explicit fallback mic.",
      ),
      {
        tags: { surface: "offscreen", mechanism: "mic-device-fallback" },
        extra: {
          requestedDeviceId,
          requestedDeviceLabel: micLabelDiagnostic(requestedDeviceLabel),
          originalError:
            error instanceof Error
              ? { name: error.name, message: error.message }
              : String(error),
        },
      },
    );

    const fallback = await chooseFallbackMicDevice(requestedDeviceLabel, [
      requestedDeviceId,
    ]);
    if (fallback) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: voiceFocusedAudioConstraints(
            fallback.deviceId,
            fallback.label,
          ),
          video: false,
        });
        return correctMicStreamIfNeeded(
          stream,
          fallback.deviceId,
          fallback.label,
        );
      } catch (fallbackError) {
        if (!isDeviceUnavailableError(fallbackError)) throw fallbackError;
        captureExtensionError(
          new Error("Explicit Clips microphone fallback was unavailable."),
          {
            tags: { surface: "offscreen", mechanism: "mic-device-fallback" },
            extra: {
              requestedDeviceId,
              requestedDeviceLabel: micLabelDiagnostic(requestedDeviceLabel),
              fallbackDeviceId: fallback.deviceId,
              fallbackDeviceLabel: micLabelDiagnostic(fallback.label),
              fallbackReason: fallback.reason,
              originalError:
                fallbackError instanceof Error
                  ? {
                      name: fallbackError.name,
                      message: fallbackError.message,
                    }
                  : String(fallbackError),
            },
          },
        );
      }
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: voiceFocusedAudioConstraints("", ""),
      video: false,
    });
    return correctMicStreamIfNeeded(stream, "", "");
  }
}

export async function correctMicStreamIfNeeded(
  stream: MediaStream,
  requestedDeviceId: string,
  requestedDeviceLabel: string,
): Promise<MediaStream> {
  const track = stream.getAudioTracks()[0];
  if (!track) return stream;
  const settings = track.getSettings?.();
  const actualDeviceId = settings?.deviceId ?? "";
  const mismatched =
    !!requestedDeviceId &&
    !!actualDeviceId &&
    actualDeviceId !== requestedDeviceId;
  const phoneLike = !requestedDeviceId && isLikelyPhoneMicLabel(track.label);
  if (!mismatched && !phoneLike) return stream;

  warnIfTrackDeviceMismatch("mic", requestedDeviceId, track);
  if (phoneLike) {
    captureExtensionError(
      new Error(
        "Captured microphone looked phone-like; retrying fallback mic.",
      ),
      {
        tags: {
          surface: "offscreen",
          mechanism: "mic-phone-capture-correction",
        },
        extra: {
          requestedDeviceId,
          requestedDeviceLabel: micLabelDiagnostic(requestedDeviceLabel),
          actualDeviceId,
          trackLabel: micLabelDiagnostic(track.label),
        },
      },
    );
  }
  const fallback = await chooseFallbackMicDevice(requestedDeviceLabel, [
    requestedDeviceId,
    actualDeviceId,
  ]);
  if (!fallback) return stream;

  try {
    const replacement = await navigator.mediaDevices.getUserMedia({
      audio: voiceFocusedAudioConstraints(fallback.deviceId, fallback.label),
      video: false,
    });
    stream.getTracks().forEach((oldTrack) => oldTrack.stop());
    return replacement;
  } catch (error) {
    captureExtensionError(
      new Error("Corrective microphone fallback failed; keeping original mic."),
      {
        tags: { surface: "offscreen", mechanism: "mic-correction-failed" },
        extra: {
          requestedDeviceId,
          requestedDeviceLabel: micLabelDiagnostic(requestedDeviceLabel),
          fallbackDeviceId: fallback.deviceId,
          fallbackDeviceLabel: micLabelDiagnostic(fallback.label),
          fallbackReason: fallback.reason,
          originalError:
            error instanceof Error
              ? { name: error.name, message: error.message }
              : String(error),
        },
      },
    );
    return stream;
  }
}

function warnIfTrackDeviceMismatch(
  kind: "mic" | "camera",
  requestedDeviceId: string,
  track: MediaStreamTrack | undefined,
): void {
  if (!requestedDeviceId || !track) return;
  const settings = track.getSettings?.();
  const actualDeviceId = settings?.deviceId ?? "";
  if (actualDeviceId && actualDeviceId === requestedDeviceId) return;
  console.warn(
    `[clips-offscreen] ${kind} device mismatch: requested`,
    requestedDeviceId,
    "but captured",
    actualDeviceId || "(unknown)",
    `label="${track.label}"`,
  );
  captureExtensionError(
    new Error(`Captured ${kind} device did not match the requested device.`),
    {
      tags: { surface: "offscreen", mechanism: `${kind}-device-mismatch` },
      extra: {
        requestedDeviceId,
        actualDeviceId,
        trackLabel: micLabelDiagnostic(track.label),
      },
    },
  );
}

async function readyVideo(stream: MediaStream): Promise<HTMLVideoElement> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await waitForMetadata(video).catch(() => undefined);
  await video.play().catch(() => undefined);
  return video;
}

function drawCameraBubble(
  ctx: CanvasRenderingContext2D,
  camera: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): void {
  const size = Math.round(Math.min(canvas.width, canvas.height) * 0.22);
  const margin = Math.round(Math.min(canvas.width, canvas.height) * 0.035);
  const cx = margin + size / 2;
  const cy = canvas.height - margin - size / 2;
  const r = size / 2;
  const vw = camera.videoWidth || size;
  const vh = camera.videoHeight || size;
  const scale = Math.max(size / vw, size / vh);
  const dw = vw * scale;
  const dh = vh * scale;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.scale(-1, 1);
  ctx.drawImage(camera, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(3, Math.round(size * 0.03));
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.stroke();
  ctx.restore();
}

const AUDIO_RESUME_TIMEOUT_MS = 2_000;

async function boundedAudioResume(audioContext: AudioContext): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    audioContext.resume().catch(() => undefined),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, AUDIO_RESUME_TIMEOUT_MS);
    }),
  ]);
  clearTimeout(timer);
}

type Compositor = {
  videoTrack: MediaStreamTrack;
  canvasStream: MediaStream;
  stop: () => void;
};

async function buildCompositor(
  displayStream: MediaStream,
  cameraStream: MediaStream,
  dims: { width: number; height: number },
  captureQuality: CaptureQuality,
): Promise<Compositor> {
  const displayVideo = await readyVideo(displayStream);
  const cameraVideo = await readyVideo(cameraStream);
  const canvas = document.createElement("canvas");
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable for compositing.");

  let running = true;
  let raf = 0;
  const draw = () => {
    if (!running) return;
    ctx.drawImage(displayVideo, 0, 0, canvas.width, canvas.height);
    if (cameraVideo.readyState >= 2) drawCameraBubble(ctx, cameraVideo, canvas);
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);

  const canvasStream = canvas.captureStream(captureFrameRate(captureQuality));
  return {
    videoTrack: canvasStream.getVideoTracks()[0],
    canvasStream,
    stop: () => {
      running = false;
      cancelAnimationFrame(raf);
      displayVideo.srcObject = null;
      cameraVideo.srcObject = null;
    },
  };
}

async function createMixedAudio(
  streams: MediaStream[],
  microphoneStream: MediaStream | null,
): Promise<{
  audioContext: AudioContext | null;
  tracks: MediaStreamTrack[];
  cleanup: () => void;
}> {
  const audioInputs = streams.flatMap((stream) =>
    stream.getAudioTracks().map((track) => ({
      track,
      isMicrophone: stream === microphoneStream,
    })),
  );
  if (!audioInputs.length) {
    return { audioContext: null, tracks: [], cleanup() {} };
  }
  if (audioInputs.length === 1 && !audioInputs[0].isMicrophone) {
    return { audioContext: null, tracks: [audioInputs[0].track], cleanup() {} };
  }

  const audioContext = new AudioContext();
  await boundedAudioResume(audioContext);
  const destination = audioContext.createMediaStreamDestination();
  for (const input of audioInputs) {
    const source = audioContext.createMediaStreamSource(
      new MediaStream([input.track]),
    );
    source.connect(destination);
    input.track.addEventListener("ended", () => {
      try {
        source.disconnect();
      } catch {
        /* already disconnected */
      }
    });
  }
  let cleanedUp = false;
  return {
    audioContext,
    tracks: destination.stream.getAudioTracks(),
    cleanup() {
      if (cleanedUp) return;
      cleanedUp = true;
    },
  };
}

async function uploadChunk(
  recording: ActiveRecording,
  blob: Blob,
  index: number,
  extra: {
    isFinal?: boolean;
    total?: number;
    durationMs?: number;
    width?: number;
    height?: number;
    hasAudio?: boolean;
    hasCamera?: boolean;
    captureMetadata?: string;
  } = {},
): Promise<UploadResult> {
  const url = chunkUploadUrl(recording.uploadUrl, {
    index,
    total: extra.total,
    isFinal: extra.isFinal,
    mimeType: recording.mimeType,
    durationMs: extra.durationMs,
    width: extra.width,
    height: extra.height,
    hasAudio: extra.hasAudio,
    hasCamera: extra.hasCamera,
    captureMetadata: extra.captureMetadata,
  });
  const body = await blob.arrayBuffer();
  const headers: Record<string, string> = {
    "Content-Type": blob.type || recording.mimeType,
    "X-Agent-Native-Frontend": "1",
  };
  if (recording.authToken) {
    headers.Authorization = `Bearer ${recording.authToken}`;
  }
  let res: Response | null = null;
  let triedFinalUploadRecovery = false;
  for (let attempt = 1; attempt <= CHUNK_UPLOAD_MAX_ATTEMPTS; attempt++) {
    try {
      res = await fetch(url, {
        method: "POST",
        headers,
        credentials: "include",
        body,
        signal: AbortSignal.timeout(
          extra.isFinal
            ? FINAL_CHUNK_UPLOAD_TIMEOUT_MS
            : CHUNK_UPLOAD_TIMEOUT_MS,
        ),
      });
    } catch (err) {
      if (attempt >= CHUNK_UPLOAD_MAX_ATTEMPTS) throw err;
      await waitForRetry(retryDelayMs(attempt));
      continue;
    }

    if (
      !res.ok &&
      attempt < CHUNK_UPLOAD_MAX_ATTEMPTS &&
      isRetryableChunkUploadStatus(res.status)
    ) {
      if (extra.isFinal && res.status === 504) {
        triedFinalUploadRecovery = true;
        await res.text().catch(() => "");
        const recovered = await waitForAcceptedRecordingAfterFinalizeError({
          uploadUrl: recording.uploadUrl,
          recordingId: recording.recordingId,
          authToken: recording.authToken,
        });
        if (recovered) return recovered;
        break;
      }
      await res.text().catch(() => "");
      await waitForRetry(retryDelayMs(attempt));
      continue;
    }

    break;
  }

  if (!res) {
    throw new Error("Upload failed: no response");
  }

  const text = await res.text().catch(() => "");
  const htmlResponse =
    res.headers.get("content-type")?.includes("text/html") === true ||
    /^\s*(?:<!doctype html|<html\b)/i.test(text);
  let data: UploadResult = {};
  if (text) {
    try {
      data = JSON.parse(text) as UploadResult;
    } catch {
      data = {};
    }
  }
  if (!res.ok) {
    console.error(
      "[clips-offscreen] chunk upload failed",
      res.status,
      "hadAuth:",
      Boolean(recording.authToken),
      htmlResponse ? "HTML error response" : text.slice(0, 200),
    );
    const storageSetupRequired =
      data?.storageSetupRequired === true ||
      isStorageSetupFailureMessage(data?.error || text);
    const error = new Error(
      htmlResponse
        ? `Chunk upload returned an HTML error response (${res.status}).`
        : storageSetupRequired
          ? STORAGE_SETUP_REQUIRED_MESSAGE
          : data?.error ||
            `Upload failed (${res.status}): ${text || res.statusText}`,
    );
    const uploadError = error as {
      finalUploadRecoveryAttempted?: boolean;
      status?: number;
      storageSetupRequired?: boolean;
      failureCode?: string;
      failureStage?: string;
    };
    uploadError.finalUploadRecoveryAttempted = triedFinalUploadRecovery;
    uploadError.status = res.status;
    uploadError.storageSetupRequired = storageSetupRequired;
    uploadError.failureCode = htmlResponse
      ? "chunk_html_error"
      : "upload_failed";
    uploadError.failureStage = "chunk_upload";
    captureExtensionError(error, {
      tags: {
        surface: "offscreen",
        recordingStep: "chunk-upload",
        httpStatus: String(res.status),
        isFinal: extra.isFinal ? "true" : "false",
      },
      extra: {
        recordingId: recording.recordingId,
        chunkIndex: index,
        chunkBytes: blob.size,
        total: extra.total,
        mimeType: blob.type || recording.mimeType,
        responseBodyTail: htmlResponse ? "" : text.slice(0, 2000),
        hadAuth: Boolean(recording.authToken),
      },
    });
    throw error;
  }
  if (htmlResponse) {
    const error = Object.assign(
      new Error(
        `Chunk upload returned an HTML error response (${res.status}).`,
      ),
      {
        status: res.status,
        failureCode: "chunk_html_error",
        failureStage: "chunk_upload",
      },
    );
    captureExtensionError(error, {
      tags: {
        surface: "offscreen",
        recordingStep: "chunk-upload",
        httpStatus: String(res.status),
      },
      extra: {
        recordingId: recording.recordingId,
        chunkIndex: index,
        responseBodyTail: "",
      },
    });
    throw error;
  }
  return data;
}

function uploadAbortUrl(uploadUrl: string): string | null {
  try {
    const url = new URL(uploadUrl);
    url.pathname = url.pathname.replace(/\/chunk$/, "/abort");
    url.search = "";
    return url.toString();
  } catch {
    return null;
  }
}

export async function abortServerUpload(
  recording: ActiveRecording,
  reason: string,
  failureCode = "upload_failed",
  failureStage?: string,
  httpStatus?: number,
): Promise<void> {
  const url = uploadAbortUrl(recording.uploadUrl);
  if (!url) return;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Agent-Native-Frontend": "1",
  };
  if (recording.authToken) {
    headers.Authorization = `Bearer ${recording.authToken}`;
  }
  const controller =
    typeof AbortController === "undefined" ? null : new AbortController();
  const timer = controller
    ? globalThis.setTimeout(() => controller.abort(), 4_000)
    : undefined;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      credentials: "include",
      body: JSON.stringify({ reason, failureCode, failureStage, httpStatus }),
      signal: controller?.signal,
    });
    if (!response.ok) {
      console.warn("[clips-offscreen] abort upload returned", response.status);
    }
  } catch (err) {
    console.warn("[clips-offscreen] abort upload failed", err);
  } finally {
    if (timer) globalThis.clearTimeout(timer);
  }
}

function retainRecordedBlob(recording: ActiveRecording, blob: Blob): void {
  if (recording.localBufferOverflow) return;
  if (recording.recordedBytes + blob.size > MAX_LOCAL_BUFFER_BYTES) {
    recording.localBufferOverflow = true;
    return;
  }
  recording.recordedBlobs.push(blob);
  recording.recordedBytes += blob.size;
}

async function uploadBlobInSlices(
  recording: ActiveRecording,
  blob: Blob,
): Promise<void> {
  const totalSlices = Math.max(1, Math.ceil(blob.size / UPLOAD_SLICE_BYTES));
  for (let sliceIndex = 0; sliceIndex < totalSlices; sliceIndex += 1) {
    if (recording.cancelled || recording.uploadFailure) return;
    const start = sliceIndex * UPLOAD_SLICE_BYTES;
    const end = Math.min(start + UPLOAD_SLICE_BYTES, blob.size);
    const slice = blob.slice(start, end, blob.type || recording.mimeType);
    const index = recording.chunkIndex++;
    await uploadChunk(recording, slice, index);
  }
}

async function uploadStreamingBlob(
  recording: ActiveRecording,
  blob: Blob,
): Promise<void> {
  if (blob.size === 0) return;
  recording.pendingStreamBlobs.push(blob);
  recording.pendingStreamBytes += blob.size;

  while (recording.pendingStreamBytes >= STREAM_CHUNK_BYTES) {
    if (recording.cancelled || recording.uploadFailure) return;
    const combined = new Blob(recording.pendingStreamBlobs, {
      type: recording.mimeType,
    });
    const head = combined.slice(0, STREAM_CHUNK_BYTES, recording.mimeType);
    const tail = combined.slice(
      STREAM_CHUNK_BYTES,
      undefined,
      recording.mimeType,
    );
    recording.pendingStreamBlobs = tail.size > 0 ? [tail] : [];
    recording.pendingStreamBytes = tail.size;
    const index = recording.chunkIndex++;
    await uploadChunk(recording, head, index);
  }
}

function stopStreams(streams: (MediaStream | null)[]): void {
  for (const stream of streams) {
    if (!stream) continue;
    for (const track of stream.getTracks()) track.stop();
  }
}

function disposePrepared(): void {
  if (preparedExpiryTimer !== null) {
    clearTimeout(preparedExpiryTimer);
    preparedExpiryTimer = null;
  }
  if (!prepared) return;
  if (prepared.endedTrack && prepared.endedListener) {
    prepared.endedTrack.removeEventListener("ended", prepared.endedListener);
  }
  prepared = null;
}

function schedulePreparedExpiry(sessionId: string): void {
  if (preparedExpiryTimer !== null) clearTimeout(preparedExpiryTimer);
  preparedExpiryTimer = setTimeout(() => {
    preparedExpiryTimer = null;
    if (!prepared || prepared.sessionId !== sessionId) return;
    stopPreparedStreams();
    disposePrepared();
    void chrome.runtime
      .sendMessage({ type: "CLIPS_PREPARED_EXPIRED", sessionId })
      .catch(() => undefined);
  }, PREPARED_CAPTURE_TTL_MS);
}

export function cleanup(
  recording: Pick<
    ActiveRecording,
    | "cleanedUp"
    | "limitTimer"
    | "maxDurationTimer"
    | "stopCompositor"
    | "cleanupAudio"
    | "outputStream"
    | "sourceStreams"
    | "audioContext"
  >,
): void {
  if (recording.cleanedUp) return;
  recording.cleanedUp = true;
  if (recording.limitTimer !== null) {
    clearInterval(recording.limitTimer);
    recording.limitTimer = null;
  }
  if (recording.maxDurationTimer !== null) {
    clearTimeout(recording.maxDurationTimer);
    recording.maxDurationTimer = null;
  }
  recording.stopCompositor?.();
  recording.cleanupAudio();
  stopStreams([recording.outputStream, ...recording.sourceStreams]);
  void recording.audioContext?.close().catch(() => undefined);
}

async function acquire(message: AcquireMessage): Promise<{
  ok: boolean;
  width: number;
  height: number;
}> {
  if (activeRecording) throw new Error("Clips is already recording.");
  stopPreparedStreams();
  disposePrepared();
  releasePendingSaveUrls();

  let displayStream: MediaStream | null = null;
  let micStream: MediaStream | null = null;
  let cameraStream: MediaStream | null = null;
  const captureQuality = message.captureQuality ?? "normal";
  const devices = await readDeviceIds({
    video: message.videoDeviceId,
    audio: message.audioDeviceId,
  });

  // Chrome cannot prompt for camera/mic in this headless document, so an
  // ungranted device rejects as a dismissal. requireMediaPermission types that
  // apart from a real cancellation; the worker sends the user to the permission
  // page instead of surfacing Chrome's "Permission dismissed" as a dead end.
  const acquireMicStream = async (): Promise<MediaStream> => {
    const audioLabel = await lookupAudioDeviceLabel(devices.audio);
    return requireMediaPermission("microphone", () =>
      getMicStream(devices.audio, audioLabel),
    );
  };

  try {
    if (message.mode === "camera") {
      cameraStream = await requireMediaPermission("camera", () =>
        getCameraStream(devices.video, captureQuality),
      );
      if (message.includeMicrophone) {
        micStream = await acquireMicStream();
      }
    } else {
      displayStream = await navigator.mediaDevices.getDisplayMedia(
        displayConstraints(
          message.surface,
          message.includeMicrophone,
          captureQuality,
        ),
      );
      if (message.includeMicrophone) {
        micStream = await acquireMicStream();
      }
      void message.includeCamera;
    }

    const videoStream = displayStream ?? cameraStream;
    if (!videoStream)
      throw new Error("No media stream was available to record.");
    const { width, height } = await streamDimensions(videoStream);

    const endedTrack = videoStream.getVideoTracks()[0] ?? null;
    const endedListener = () => {
      void chrome.runtime.sendMessage({
        type: "CLIPS_NATIVE_ENDED",
        sessionId: message.sessionId,
      });
    };
    endedTrack?.addEventListener("ended", endedListener);

    prepared = {
      sessionId: message.sessionId,
      mode: message.mode,
      captureQuality,
      displayStream,
      micStream,
      cameraStream,
      width,
      height,
      endedListener,
      endedTrack,
    };
    schedulePreparedExpiry(message.sessionId);
    return { ok: true, width, height };
  } catch (error) {
    stopStreams([displayStream, micStream, cameraStream]);
    throw error;
  }
}

function stopPreparedStreams(): void {
  if (!prepared) return;
  stopStreams([
    prepared.displayStream,
    prepared.micStream,
    prepared.cameraStream,
  ]);
}

async function begin(message: BeginMessage): Promise<{
  ok: boolean;
  width: number;
  height: number;
  hasAudio: boolean;
  hasCamera: boolean;
}> {
  const ready = prepared;
  if (!ready || ready.sessionId !== message.sessionId) {
    throw new Error("No prepared Clips capture was found.");
  }
  if (activeRecording) throw new Error("Clips is already recording.");

  const videoStream = ready.displayStream ?? ready.cameraStream;
  const directVideoTrack = videoStream?.getVideoTracks()[0];
  if (directVideoTrack?.readyState !== "live") {
    throw new Error("Capture video track was lost.");
  }

  let compositor: Compositor | null = null;
  let videoTrack = directVideoTrack;
  if (ready.displayStream && ready.cameraStream) {
    compositor = await buildCompositor(
      ready.displayStream,
      ready.cameraStream,
      {
        width: ready.width,
        height: ready.height,
      },
      ready.captureQuality,
    );
    videoTrack = compositor.videoTrack;
    if (preparedCaptureReleased(ready)) {
      compositor.stop();
      stopStreams([compositor.canvasStream]);
      throw new Error(PREPARED_CAPTURE_RELEASED);
    }
  }

  const audioInputs = [
    ...(ready.displayStream ? [ready.displayStream] : []),
    ...(ready.micStream ? [ready.micStream] : []),
    ...(ready.mode === "camera" && ready.cameraStream
      ? [ready.cameraStream]
      : []),
  ];
  const mixedAudio = await createMixedAudio(audioInputs, ready.micStream);
  const setupLost = preparedCaptureReleased(ready)
    ? PREPARED_CAPTURE_RELEASED
    : isLiveTrack(directVideoTrack)
      ? null
      : "Capture video track was lost.";
  if (setupLost !== null) {
    compositor?.stop();
    stopStreams([compositor?.canvasStream ?? null]);
    mixedAudio.cleanup();
    void mixedAudio.audioContext?.close().catch(() => undefined);
    throw new Error(setupLost);
  }

  const outputStream = new MediaStream([videoTrack, ...mixedAudio.tracks]);
  const mimeType = pickMimeType() || "video/webm";
  const recorder = new MediaRecorder(outputStream, {
    mimeType,
    videoBitsPerSecond: 8_000_000,
    audioBitsPerSecond: 128_000,
  });

  let resolveStopped: (result: UploadResult) => void = () => undefined;
  let rejectStopped: (error: Error) => void = () => undefined;
  const stopped = new Promise<UploadResult>((resolve, reject) => {
    resolveStopped = resolve;
    rejectStopped = reject;
  });

  const recording: ActiveRecording = {
    sessionId: ready.sessionId,
    recordingId: message.recordingId,
    uploadUrl: message.uploadUrl,
    uploadMode: message.uploadMode ?? "buffered",
    authToken: message.authToken ?? null,
    transcriptUrl: message.transcriptUrl ?? null,
    mode: ready.mode,
    captureQuality: ready.captureQuality,
    requestedFrameRate: captureFrameRate(ready.captureQuality),
    trackReportedFrameRate: trackReportedCaptureFrameRate(outputStream),
    startedAtMs: 0,
    duration: createRecordingDurationState(),
    mimeType,
    recorder,
    outputStream,
    sourceStreams: [
      ...(ready.displayStream ? [ready.displayStream] : []),
      ...(ready.micStream ? [ready.micStream] : []),
      ...(ready.cameraStream ? [ready.cameraStream] : []),
      ...(compositor ? [compositor.canvasStream] : []),
    ],
    audioContext: mixedAudio.audioContext,
    cleanupAudio: mixedAudio.cleanup,
    chunkIndex: 0,
    uploadChain: Promise.resolve(),
    uploadPromises: [],
    uploadFailure: null,
    recordedBlobs: [],
    recordedBytes: 0,
    localBufferOverflow: false,
    pendingStreamBlobs: [],
    pendingStreamBytes: 0,
    cancelled: false,
    cleanedUp: false,
    restarting: false,
    startTimer: null,
    awaitingStartNow: message.deferStart === true,
    maxClipDurationMs: parseClipDurationLimitMs(message.maxClipDurationMs),
    limitTimer: null,
    maxDurationTimer: null,
    maxDurationMs:
      typeof message.maxDurationMs === "number" &&
      Number.isFinite(message.maxDurationMs) &&
      message.maxDurationMs > 0
        ? Math.max(1_000, Math.min(120_000, message.maxDurationMs))
        : null,
    stopCompositor: compositor?.stop ?? null,
    displaySource: ready.displayStream,
    cameraSource: ready.cameraStream,
    micSource: ready.micStream,
    dimensions: { width: ready.width, height: ready.height },
    hasAudio: outputStream.getAudioTracks().length > 0,
    hasCamera:
      typeof message.hasCamera === "boolean"
        ? message.hasCamera
        : ready.mode === "camera",
    nativeTranscription: createNativeTranscriptionCapture({
      enabled: Boolean(ready.micStream),
    }),
    nativeTranscript: "",
    nativeTranscriptFailure: null,
    nativeTranscriptSaved: false,
    pageTrack: createPageTrack(message, ready, Boolean(compositor)),
    pageTrackTabId: message.pageTrack?.tabId ?? null,
    stopped,
    resolveStopped,
    rejectStopped,
  };
  if (preparedExpiryTimer !== null) {
    clearTimeout(preparedExpiryTimer);
    preparedExpiryTimer = null;
  }
  prepared = null;
  activeRecording = recording;

  recorder.addEventListener("dataavailable", (event) => {
    if (recording.cancelled || !event.data || event.data.size === 0) {
      return;
    }
    retainRecordedBlob(recording, event.data);
    if (recording.uploadFailure) return;
    const upload = recording.uploadChain
      .then(() =>
        recording.cancelled || recording.uploadFailure
          ? undefined
          : recording.uploadMode === "streaming"
            ? uploadStreamingBlob(recording, event.data)
            : uploadBlobInSlices(recording, event.data),
      )
      .catch((err) => {
        recording.uploadFailure =
          err instanceof Error ? err : new Error(String(err));
        captureExtensionError(recording.uploadFailure, {
          tags: {
            surface: "offscreen",
            recordingStep: "dataavailable-upload",
          },
          extra: {
            recordingId: recording.recordingId,
            blobBytes: event.data.size,
            chunkIndex: recording.chunkIndex,
            mimeType: event.data.type || recording.mimeType,
          },
        });
        reportStatus(recording.sessionId, "error", {
          error: recording.uploadFailure.message,
        });
        if (recorder.state !== "inactive") recorder.stop();
      });
    recording.uploadChain = upload.then(() => undefined);
    recording.uploadPromises.push(upload);
  });

  recorder.addEventListener("stop", () => {
    void finalizeStop(recording);
  });

  const delay = Math.max(0, message.startDelayMs ?? 0);
  if (recording.awaitingStartNow) {
    console.log("[clips-offscreen] recorder waiting for its capture host");
  } else if (delay > 0) {
    recording.startTimer = setTimeout(() => {
      recording.startTimer = null;
      startRecorderNow(recording);
    }, delay);
  } else {
    startRecorderNow(recording);
  }

  return {
    ok: true,
    width: recording.dimensions.width,
    height: recording.dimensions.height,
    hasAudio: recording.hasAudio,
    hasCamera: recording.hasCamera,
  };
}

function playStartChime(): void {
  try {
    const ctx = new AudioContext();
    void ctx.resume().catch(() => undefined);
    void scheduleReadyChime(ctx).finally(() => {
      void ctx.close().catch(() => undefined);
    });
  } catch {
    /* audio unavailable */
  }
}

// Hosted takes stop at the server's per-clip cap through the same worker path
// as the user's Stop, so the clip finalizes and uploads instead of running into
// the byte cap mid-upload. Paused time does not count toward the cap.
function armClipDurationLimit(recording: ActiveRecording): void {
  if (recording.limitTimer !== null) clearInterval(recording.limitTimer);
  recording.limitTimer = null;
  if (recording.maxClipDurationMs === null) return;
  recording.limitTimer = setInterval(() => {
    // A restart reuses the session id, so a superseded take's timer must never
    // send an end for the replacement take.
    if (activeRecording !== recording) {
      if (recording.limitTimer !== null) clearInterval(recording.limitTimer);
      recording.limitTimer = null;
      return;
    }
    if (
      !reachedClipDurationLimit(
        recording.duration,
        Date.now(),
        recording.maxClipDurationMs,
      )
    ) {
      return;
    }
    if (recording.limitTimer !== null) clearInterval(recording.limitTimer);
    recording.limitTimer = null;
    void chrome.runtime.sendMessage({
      type: "CLIPS_NATIVE_ENDED",
      sessionId: recording.sessionId,
    });
  }, 1000);
}

function startRecorderNow(recording: ActiveRecording): void {
  if (recording.cancelled) return;
  try {
    playStartChime();
    recording.recorder.addEventListener(
      "start",
      (event) => {
        const eventTimeMs = performance.timeOrigin + event.timeStamp;
        recording.startedAtMs = Number.isFinite(eventTimeMs)
          ? Math.round(eventTimeMs)
          : Date.now();
        recording.duration = startRecordingDuration(recording.startedAtMs);
        recording.pageTrack?.start(recording.startedAtMs);
        armClipDurationLimit(recording);
        if (recording.maxDurationMs !== null) {
          recording.maxDurationTimer = setTimeout(() => {
            recording.maxDurationTimer = null;
            if (
              activeRecording === recording &&
              recording.recorder.state !== "inactive"
            ) {
              recording.recorder.stop();
            }
          }, recording.maxDurationMs);
        }
        console.log("[clips-offscreen] recorder start event received");
        reportStatus(recording.sessionId, "recording", {
          recordingId: recording.recordingId,
          startedAtMs: recording.startedAtMs,
          startUncertaintyMs: 1,
          captureMode: recording.captureQuality,
          requestedFrameRate: recording.requestedFrameRate,
          trackReportedFrameRate: recording.trackReportedFrameRate,
          observedFrameRate: null,
          width: recording.dimensions.width,
          height: recording.dimensions.height,
          hasAudio: recording.hasAudio,
          hasCamera: recording.hasCamera,
          mimeType: recording.mimeType,
        });
      },
      { once: true },
    );
    recording.recorder.start(2000);
    recording.nativeTranscription.start();
  } catch (err) {
    captureExtensionError(err, {
      tags: {
        surface: "offscreen",
        recordingStep: "recorder-start",
      },
      extra: {
        recordingId: recording.recordingId,
        mimeType: recording.mimeType,
        width: recording.dimensions.width,
        height: recording.dimensions.height,
        hasAudio: recording.hasAudio,
        hasCamera: recording.hasCamera,
      },
    });
    recording.cancelled = true;
    recording.nativeTranscription.cancel();
    recording.pageTrack?.discard();
    cleanup(recording);
    if (activeRecording === recording) activeRecording = null;
    reportStatus(recording.sessionId, "error", {
      recordingId: recording.recordingId,
      error: err instanceof Error ? err.message : "Could not start recording.",
      recordingStep: "recorder-start",
    });
  }
}

function recordingDownloadFilename(recording: ActiveRecording): string {
  const ext = /mp4/i.test(recording.mimeType) ? "mp4" : "webm";
  const stamp = new Date(recording.startedAtMs || Date.now())
    .toISOString()
    .replace(/[:.]/g, "-")
    .replace("T", "_")
    .slice(0, 19);
  return `clip-${stamp}.${ext}`;
}

async function saveNativeTranscript(recording: ActiveRecording): Promise<void> {
  if (recording.nativeTranscriptSaved || !recording.transcriptUrl) return;
  const captured = await recording.nativeTranscription.stop();
  recording.nativeTranscript = captured.text.trim();
  recording.nativeTranscriptFailure = captured.failureReason;

  const body = {
    recordingId: recording.recordingId,
    fullText: recording.nativeTranscript,
    source: "web-speech",
    ...(recording.nativeTranscriptFailure
      ? { failureReason: recording.nativeTranscriptFailure }
      : {}),
  };
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Agent-Native-Frontend": "1",
    ...(recording.authToken
      ? { Authorization: `Bearer ${recording.authToken}` }
      : {}),
  };
  const response = await fetch(recording.transcriptUrl, {
    method: "POST",
    headers,
    credentials: "include",
    cache: "no-store",
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) {
    throw new Error(`Native transcript save failed (${response.status}).`);
  }
  recording.nativeTranscriptSaved = true;
}

async function saveRecordingToDisk(
  recording: ActiveRecording,
): Promise<{ savedToDisk: boolean; savedFilename?: string }> {
  if (
    recording.cancelled ||
    recording.localBufferOverflow ||
    recording.recordedBlobs.length === 0 ||
    recording.recordedBytes < MIN_LOCAL_SAVE_BYTES
  ) {
    return { savedToDisk: false };
  }
  try {
    const blob = new Blob(recording.recordedBlobs, {
      type: recording.mimeType,
    });
    const objectUrl = URL.createObjectURL(blob);
    pendingSaveUrls.add(objectUrl);
    const filename = recordingDownloadFilename(recording);
    const response = (await chrome.runtime.sendMessage({
      type: "CLIPS_SAVE_RECORDING_TO_DISK",
      sessionId: recording.sessionId,
      url: objectUrl,
      filename,
    })) as { ok?: boolean } | undefined;
    if (response?.ok) return { savedToDisk: true, savedFilename: filename };
    pendingSaveUrls.delete(objectUrl);
    URL.revokeObjectURL(objectUrl);
    return { savedToDisk: false };
  } catch (err) {
    captureExtensionError(err, {
      tags: { surface: "offscreen", recordingStep: "save-to-disk" },
      extra: {
        recordingId: recording.recordingId,
        bytes: recording.recordedBytes,
      },
    });
    return { savedToDisk: false };
  }
}

async function finalizeStop(recording: ActiveRecording): Promise<void> {
  if (recording.restarting) {
    return;
  }
  if (recording.cancelled) {
    recording.pageTrack?.discard();
    cleanup(recording);
    if (activeRecording === recording) activeRecording = null;
    recording.resolveStopped({ ok: true, status: "cancelled" });
    return;
  }
  recording.duration = pauseRecordingDuration(recording.duration, Date.now());
  const durationMs = recording.duration.elapsedMs;
  void recording.pageTrack?.stop();
  try {
    await saveNativeTranscript(recording);
  } catch (error) {
    console.warn("[clips-offscreen] native transcript save failed", error);
    captureExtensionError(error, {
      tags: {
        surface: "offscreen",
        recordingStep: "save-native-transcript",
      },
      extra: { recordingId: recording.recordingId },
    });
  }
  reportStatus(recording.sessionId, "uploading", {
    recordingId: recording.recordingId,
  });
  try {
    const settled = await Promise.allSettled(recording.uploadPromises);
    if (recording.uploadFailure) throw recording.uploadFailure;
    const rejected = settled.find(
      (item): item is PromiseRejectedResult => item.status === "rejected",
    );
    if (rejected) {
      throw rejected.reason instanceof Error
        ? rejected.reason
        : new Error(String(rejected.reason));
    }
    if (recording.chunkIndex === 0) {
      console.warn(
        "[clips-offscreen] finalizing with 0 chunks — empty recording.",
        "recorderStarted:",
        recording.startedAtMs > 0,
        "durationMs:",
        durationMs,
        "hadAuth:",
        Boolean(recording.authToken),
      );
    } else {
      console.log(
        "[clips-offscreen] finalizing",
        recording.chunkIndex,
        "chunk(s), durationMs:",
        durationMs,
      );
    }
    let result: UploadResult;
    try {
      const finalBlob =
        recording.uploadMode === "streaming"
          ? new Blob(recording.pendingStreamBlobs, { type: recording.mimeType })
          : new Blob([], { type: recording.mimeType });
      recording.pendingStreamBlobs = [];
      recording.pendingStreamBytes = 0;
      const finalIndex = recording.chunkIndex;
      result = await uploadChunk(recording, finalBlob, finalIndex, {
        isFinal: true,
        total: finalIndex + (finalBlob.size > 0 ? 1 : 0),
        durationMs,
        width: recording.dimensions.width,
        height: recording.dimensions.height,
        hasAudio: recording.hasAudio,
        hasCamera: recording.hasCamera,
        captureMetadata: JSON.stringify({
          captureMode: recording.captureQuality,
          requestedFrameRate: recording.requestedFrameRate,
          trackReportedFrameRate: recording.trackReportedFrameRate,
          observedFrameRate: null,
          width: recording.dimensions.width,
          height: recording.dimensions.height,
          startedAtMs: recording.startedAtMs || null,
          startUncertaintyMs: recording.startedAtMs > 0 ? 1 : null,
          startClockSource:
            recording.startedAtMs > 0 ? "media-recorder-start-event" : null,
        }),
      });
      result = {
        ...result,
        ...(recording.nativeTranscript
          ? { nativeTranscript: recording.nativeTranscript }
          : {}),
        ...(recording.nativeTranscriptFailure
          ? { nativeTranscriptFailure: recording.nativeTranscriptFailure }
          : {}),
      };
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      (error as { finalUpload?: boolean }).finalUpload = true;
      throw error;
    }
    cleanup(recording);
    if (activeRecording === recording) activeRecording = null;
    reportStatus(recording.sessionId, "complete", {
      recordingId: recording.recordingId,
      result,
    });
    recording.resolveStopped(result);
    if (recording.pageTrack) {
      void finishPageTrack(recording, recording.pageTrack);
    }
  } catch (err) {
    cleanup(recording);
    if (activeRecording === recording) activeRecording = null;
    const error = err instanceof Error ? err : new Error(String(err));

    if (isFinalUploadRecoveryCandidate(error)) {
      const recovered = await waitForAcceptedRecordingAfterFinalizeError({
        uploadUrl: recording.uploadUrl,
        recordingId: recording.recordingId,
        authToken: recording.authToken,
      });
      if (recovered) {
        console.warn(
          "[clips-offscreen] final upload looked failed, but the recording is ready; treating as saved.",
          {
            recordingId: recording.recordingId,
            originalError: error.message,
          },
        );
        reportStatus(recording.sessionId, "complete", {
          recordingId: recording.recordingId,
          result: recovered,
        });
        recording.resolveStopped(recovered);
        if (recording.pageTrack) {
          void finishPageTrack(recording, recording.pageTrack);
        }
        return;
      }
    }

    captureExtensionError(error, {
      tags: {
        surface: "offscreen",
        recordingStep: "finalize-stop",
      },
      extra: {
        recordingId: recording.recordingId,
        chunkCount: recording.chunkIndex,
        mimeType: recording.mimeType,
        durationMs,
      },
    });
    const saved = await saveRecordingToDisk(recording);
    if (!(error as { storageSetupRequired?: boolean }).storageSetupRequired) {
      const details = error as Error & {
        failureCode?: string;
        failureStage?: string;
        status?: number;
      };
      await abortServerUpload(
        recording,
        error.message,
        details.failureCode === "chunk_html_error"
          ? "chunk_html_error"
          : "upload_failed",
        details.failureStage,
        details.status,
      );
    }
    reportStatus(recording.sessionId, "error", {
      recordingId: recording.recordingId,
      error: error.message,
      storageSetupRequired: (error as { storageSetupRequired?: boolean })
        .storageSetupRequired,
      savedToDisk: saved.savedToDisk,
      savedFilename: saved.savedFilename,
    });
    recording.pageTrack?.discard();
    recording.rejectStopped(error);
  }
}

function pause(message: SimpleMessage): { ok: boolean } {
  const recording = activeRecording;
  if (recording && recording.sessionId === message.sessionId) {
    if (recording.recorder.state === "recording") {
      recording.recorder.pause();
      recording.nativeTranscription.pause();
      recording.pageTrack?.pause();
      recording.duration = pauseRecordingDuration(
        recording.duration,
        Date.now(),
      );
    }
    reportStatus(recording.sessionId, "paused", {
      recordingId: recording.recordingId,
    });
  }
  return { ok: true };
}

function resume(message: SimpleMessage): { ok: boolean } {
  const recording = activeRecording;
  if (recording && recording.sessionId === message.sessionId) {
    if (recording.recorder.state === "paused") {
      recording.recorder.resume();
      recording.nativeTranscription.resume();
      recording.pageTrack?.resume();
      recording.duration = resumeRecordingDuration(
        recording.duration,
        Date.now(),
      );
    }
    reportStatus(recording.sessionId, "recording", {
      recordingId: recording.recordingId,
    });
  }
  return { ok: true };
}

async function stop(
  message: SimpleMessage,
): Promise<{ ok: boolean; result: UploadResult }> {
  const recording = activeRecording;
  if (!recording || recording.sessionId !== message.sessionId) {
    throw new Error("No active Clips recording was found.");
  }
  if (clearPendingStart(recording)) {
    recording.cancelled = true;
    recording.pageTrack?.discard();
    cleanup(recording);
    if (activeRecording === recording) activeRecording = null;
    return { ok: true, result: { ok: true, status: "cancelled" } };
  }
  if (recording.recorder.state !== "inactive") recording.recorder.stop();
  return { ok: true, result: await recording.stopped };
}

function preparedCaptureReleased(ready: PreparedStreams): boolean {
  return prepared !== ready || activeRecording !== null;
}

function isLiveTrack(track: MediaStreamTrack): boolean {
  return track.readyState === "live";
}

function clearPendingStart(recording: ActiveRecording): boolean {
  const pending = recording.startTimer !== null || recording.awaitingStartNow;
  if (recording.startTimer !== null) clearTimeout(recording.startTimer);
  recording.startTimer = null;
  recording.awaitingStartNow = false;
  return pending;
}

async function cancel(
  message: SimpleMessage,
): Promise<{ ok: boolean; error?: string }> {
  const recording = activeRecording;
  if (recording && recording.sessionId === message.sessionId) {
    recording.cancelled = true;
    recording.nativeTranscription.cancel();
    recording.pageTrack?.discard();
    clearPendingStart(recording);
    const outcome = await stopRecorderWithin(
      recording.recorder,
      recording.stopped,
      CANCEL_STOP_TIMEOUT_MS,
    );
    if (outcome !== "stopped") {
      cleanup(recording);
      if (activeRecording === recording) activeRecording = null;
      recording.resolveStopped({ ok: true, status: "cancelled" });
    }
    if (message.failureCode === "user_cancelled") {
      await abortServerUpload(
        recording,
        message.reason ?? "Recording cancelled by user",
        "user_cancelled",
      );
    }
    if (outcome === "timed-out") {
      return {
        ok: false,
        error: `The recorder did not confirm it stopped within ${CANCEL_STOP_TIMEOUT_MS / 1000} seconds; its streams were released.`,
      };
    }
  } else if (prepared && prepared.sessionId === message.sessionId) {
    stopPreparedStreams();
    disposePrepared();
  }
  return { ok: true };
}

export function startNow(message: SimpleMessage): {
  ok: boolean;
  started: boolean;
  error?: string;
} {
  const recording = activeRecording;
  if (
    !recording ||
    recording.sessionId !== message.sessionId ||
    recording.cancelled
  ) {
    return { ok: true, started: false };
  }
  const deferred = recording.awaitingStartNow;
  if (!clearPendingStart(recording)) {
    return { ok: true, started: recording.recorder.state !== "inactive" };
  }
  const source = recording.displaySource ?? recording.cameraSource;
  if (deferred && !source?.getVideoTracks().some(isLiveTrack)) {
    recording.cancelled = true;
    recording.nativeTranscription.cancel();
    recording.pageTrack?.discard();
    cleanup(recording);
    if (activeRecording === recording) activeRecording = null;
    recording.resolveStopped({ ok: true, status: "cancelled" });
    return {
      ok: false,
      started: false,
      error: "Capture video track was lost.",
    };
  }
  startRecorderNow(recording);
  return { ok: true, started: activeRecording === recording };
}

function getRecordingState(): {
  ok: boolean;
  activeSessionId?: string;
  activeRecordingId?: string;
  preparedSessionId?: string;
  preparedCaptureMode?: CaptureQuality;
  preparedVideoLive?: boolean;
} {
  return {
    ok: true,
    ...(activeRecording ? { activeSessionId: activeRecording.sessionId } : {}),
    ...(activeRecording?.recordingId
      ? { activeRecordingId: activeRecording.recordingId }
      : {}),
    ...(prepared ? { preparedSessionId: prepared.sessionId } : {}),
    ...(prepared ? { preparedCaptureMode: prepared.captureQuality } : {}),
    ...(prepared
      ? {
          preparedVideoLive:
            (prepared.displayStream ?? prepared.cameraStream)
              ?.getVideoTracks()
              .some((track) => track.readyState === "live") ?? false,
        }
      : {}),
  };
}

async function restart(
  message: SimpleMessage,
): Promise<{ ok: boolean; width: number; height: number }> {
  const recording = activeRecording;
  if (!recording || recording.sessionId !== message.sessionId) {
    throw new Error("No active Clips recording to restart.");
  }
  recording.restarting = true;
  recording.cancelled = true;
  if (recording.limitTimer !== null) clearInterval(recording.limitTimer);
  recording.limitTimer = null;
  recording.nativeTranscription.cancel();
  recording.pageTrack?.discard();
  if (recording.recorder.state !== "inactive") recording.recorder.stop();
  recording.stopCompositor?.();
  recording.cleanupAudio();
  void recording.audioContext?.close().catch(() => undefined);
  activeRecording = null;

  prepared = {
    sessionId: recording.sessionId,
    mode: recording.mode,
    captureQuality: recording.captureQuality,
    displayStream: recording.displaySource,
    cameraStream: recording.cameraSource,
    micStream: recording.micSource,
    width: recording.dimensions.width,
    height: recording.dimensions.height,
    endedListener: null,
    endedTrack: null,
  };
  schedulePreparedExpiry(recording.sessionId);
  return {
    ok: true,
    width: recording.dimensions.width,
    height: recording.dimensions.height,
  };
}

function pageTrackCapture(stream: MediaStream): PageTrackCapture {
  const surfaces = stream
    .getVideoTracks()
    .map((track) => track.getSettings().displaySurface);
  if (surfaces.includes("browser")) return "tab";
  if (surfaces.includes("window")) return "window";
  return "display";
}

function extensionPlatform(): string {
  const agent = (
    navigator as Navigator & { userAgentData?: { platform?: string } }
  ).userAgentData;
  return agent?.platform || navigator.platform || "unknown";
}

function createPageTrack(
  message: BeginMessage,
  ready: PreparedStreams,
  hasCameraBubble: boolean,
): PageTrack | null {
  if (!message.pageTrack || ready.mode !== "screen" || !ready.displayStream) {
    return null;
  }
  const recordingId = message.recordingId;
  return new PageTrack({
    tracksUrl: message.pageTrack.tracksUrl,
    authToken: message.authToken ?? null,
    capture: pageTrackCapture(ready.displayStream),
    captureWidthPx: ready.width,
    captureHeightPx: ready.height,
    camera: hasCameraBubble ? "bubble" : "none",
    writer: {
      surface: "extension",
      app: "Clips Chrome Extension",
      version: chrome.runtime.getManifest().version,
      os: extensionPlatform(),
    },
    report: (error, step) => {
      captureExtensionError(error, {
        tags: { surface: "offscreen", recordingStep: step },
        extra: { recordingId },
      });
    },
  });
}

async function finishPageTrack(
  recording: ActiveRecording,
  track: PageTrack,
): Promise<void> {
  const outcome = await track.finish();
  if (outcome.status === "failed") {
    captureExtensionError(new Error(outcome.reason), {
      tags: { surface: "offscreen", recordingStep: "page-track-finish" },
      extra: { recordingId: recording.recordingId },
    });
  } else if (outcome.status === "stopped") {
    console.warn("[clips-offscreen] page track stopped:", outcome.reason);
  }
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== PAGE_TRACK_PORT_NAME) return;
  const recording = activeRecording;
  const sender = port.sender;
  if (
    !recording?.pageTrack ||
    sender?.id !== chrome.runtime.id ||
    sender.frameId !== 0 ||
    sender.tab?.id === undefined ||
    sender.tab.id !== recording.pageTrackTabId
  ) {
    port.disconnect();
    return;
  }
  recording.pageTrack.connect(port);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== "object") return false;
  const type = (message as { type?: unknown }).type;
  let task: Promise<unknown> | null = null;
  switch (type) {
    case "CLIPS_OFFSCREEN_ACQUIRE":
      task = acquire(message as AcquireMessage);
      break;
    case "CLIPS_OFFSCREEN_BEGIN":
      task = begin(message as BeginMessage);
      break;
    case "CLIPS_OFFSCREEN_PAUSE":
      task = Promise.resolve(pause(message as SimpleMessage));
      break;
    case "CLIPS_OFFSCREEN_RESUME":
      task = Promise.resolve(resume(message as SimpleMessage));
      break;
    case "CLIPS_OFFSCREEN_STOP":
      task = stop(message as SimpleMessage);
      break;
    case "CLIPS_OFFSCREEN_CANCEL":
      task = cancel(message as SimpleMessage);
      break;
    case "CLIPS_OFFSCREEN_RESTART":
      task = restart(message as SimpleMessage);
      break;
    case "CLIPS_OFFSCREEN_START_NOW":
      task = Promise.resolve(startNow(message as SimpleMessage));
      break;
    case "CLIPS_OFFSCREEN_STATUS":
      task = Promise.resolve(getRecordingState());
      break;
    case "CLIPS_OFFSCREEN_COPY_TEXT":
      task = copyTextToClipboard(message as CopyTextMessage);
      break;
    default:
      return false;
  }

  void task.then(sendResponse).catch((err) => sendResponse(errorResponse(err)));
  return true;
});

export function errorResponse(error: unknown): {
  ok: false;
  error: string;
  errorCode?: string;
  errorDevice?: string;
} {
  if (error instanceof MediaPermissionRequiredError) {
    return {
      ok: false,
      error: error.message,
      errorCode: error.code,
      errorDevice: error.device,
    };
  }
  return {
    ok: false,
    error: error instanceof Error ? error.message : "Recording failed.",
  };
}
