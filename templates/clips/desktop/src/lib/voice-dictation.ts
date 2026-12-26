import type { VoiceContextPack } from "@agent-native/core/voice";
import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";

import { applyBacktrack } from "./backtrack";
import { isMediaConstraintFailure } from "./media-capture-constraints";
import {
  reduceDictationInput,
  type DictationInputAction,
  type DictationInputEvent,
  type DictationPressOwner,
} from "./dictation-link-input";
import {
  configureVocabularyClient,
  currentVocabulary,
  loadVocabulary,
  recordPasteForLearn,
} from "./personal-vocabulary";
import { isMacPlatform } from "./platform";
import {
  onAudioLevel,
  onFinalTranscript,
  onPartialTranscript,
  onSpeechError,
  isUnavailableSelectedMicrophoneError,
} from "./transcription-engine";
import {
  createVoiceDictationLifecycle,
  finalizeDictationText,
  isCurrentDictationRun,
  saveDictationHistoryRequest,
} from "./voice-dictation-lifecycle";
import type {
  DictationFailure,
  DictationEmptyFailure,
  DictationFinalizationResult,
  DictationFinalizationStage,
  DictationLifecyclePhase,
  DictationInsertion,
} from "./voice-dictation-lifecycle";
import { resolveDictationRoute } from "./voice-settings";
import type { VoiceEngine, VoicePolish } from "./voice-settings";

export type VoiceShortcutPreference =
  | "fn"
  | "cmd-shift-space"
  | "ctrl-shift-space"
  | "custom"
  | "both";
export type VoiceMode = "push-to-talk" | "toggle";

type ServerVoiceProvider =
  | "auto"
  | "builder-gemini"
  | "builder"
  | "gemini"
  | "groq";

type FlowState =
  | "idle"
  | "recording"
  | "processing"
  | "complete"
  | "copied"
  | "cancelled"
  | "error";
type FlowProcessingStage =
  | "initializing"
  | "finalizing"
  | "transcribing"
  | "cleaning"
  | "pasting"
  | "saving-history";
/** Why a dictation that asked for Parakeet ran on Apple Speech. */
export type ParakeetUnavailableReason =
  | "missing"
  | "downloading"
  | "loading"
  | "busy"
  | "failed";

const PARAKEET_UNAVAILABLE_REASONS = new Map<string, ParakeetUnavailableReason>(
  [
    ["missing", "missing"],
    ["downloading", "downloading"],
    ["loading", "loading"],
    // Evicted from memory; it is loading again.
    ["unloaded", "loading"],
    ["busy", "busy"],
    ["failed", "failed"],
  ],
);

/**
 * The reason in a Parakeet start's `parakeet-model-not-ready:<reason>`
 * refusal, or null for any other error, including a refusal with a reason
 * this build doesn't know.
 */
export function parakeetUnavailableReason(
  error: unknown,
): ParakeetUnavailableReason | null {
  const reason = /parakeet-model-not-ready:([a-z]+)/.exec(String(error))?.[1];
  return PARAKEET_UNAVAILABLE_REASONS.get(reason ?? "") ?? null;
}

interface FlowStateDetails {
  runId?: number;
  startedAtMs?: number;
  failure?: DictationFailure;
  engineFallback?: ParakeetUnavailableReason;
  insertion?: DictationInsertion | null;
  recoverable?: boolean;
  historySaved?: boolean;
  retryHistory?: boolean;
  cleanupFailed?: boolean;
  backtrackFailed?: boolean;
  transcript?: string;
  originalTranscript?: string;
}
type VoiceShortcutSource =
  | "fn"
  | "cmd-shift-space"
  | "ctrl-shift-space"
  | "custom"
  // clips://dictate links (Stream Deck): push-to-talk down/up, and hands-free.
  | "link"
  | "link-hands-free";

interface DesktopVoiceDictationOptions {
  enabled: boolean;
  serverUrl: string;
  shortcut: VoiceShortcutPreference;
  mode: VoiceMode;
  engine: VoiceEngine;
  polish: VoicePolish;
  micDeviceId?: string | null;
  micDeviceLabel?: string | null;
  instructions?: string;
}

interface VoiceShortcutEvent {
  source?: VoiceShortcutSource;
  /** On a stop: how long the key was down, measured where it was pressed. */
  heldMs?: number;
  /**
   * A push-to-talk link pressed while a dictation it didn't start runs: it
   * may stop a hands-free run, never start one.
   */
  stopOnly?: boolean;
}

interface DictationHistoryContext {
  runId: number;
  historyId: string;
  startedAt: number;
  triggerSource?: VoiceShortcutSource;
  historyFullText?: string;
  historyCleanedText?: string | null;
  historySaved?: boolean;
  historySavePromise?: Promise<void> | null;
  terminalFailure?: DictationFailure;
  insertionOutcome?: DictationInsertion;
}

interface VoiceSession extends DictationHistoryContext {
  kind: "server" | "browser" | "native" | "whisper" | "parakeet";
  stream: MediaStream | null;
  recorder: MediaRecorder | null;
  chunks: Blob[];
  audioContext: AudioContext | null;
  analyser: AnalyserNode | null;
  raf: number | null;
  mimeType: string;
  recognition: SpeechRecognition | null;
  browserTranscript: string;
  finalTranscriptParts: string[];
  interimTranscript: string;
  lastResultAt: number;
  releasedAtMs?: number;
  meterHasRealSignal?: boolean;
  stopping: boolean;
  starting?: boolean;
  transcribeAbort: AbortController | null;
  cancelled: boolean;
  recognitionFailure?: DictationEmptyFailure;
  nativeFinalizationStarted?: boolean;
  browserFinalizationStarted?: boolean;
  onNativeFinalize?: (() => void) | null;
  cleanupProvider?: ServerVoiceProvider | null;
  finalizationStage?: DictationFinalizationStage;
  finalizationPromise?: Promise<DictationFinalizationResult>;
  nativeFinalizeTimer?: number | undefined;
  /** Pending while the mic stays open past release; the engine has not been
   * told to stop yet. */
  releaseTailTimer?: number | undefined;
  /** Set when this dictation asked for Parakeet and got Apple Speech. */
  engineFallback?: ParakeetUnavailableReason;
}

type DictationTimingPhase = "release" | "finalization" | "cleanup" | "paste";

interface OnDeviceDictationTranscript {
  text: string;
  pass: "live" | "fallback";
  releaseToTextMs: number;
  audioMs: number;
}

/** Whether a dictation's speech check heard anyone; `unchecked` when it
 * could not tell. */
type DictationVoice = "heard" | "silent" | "unchecked";

/** What `native_speech_stop` returns for a dictation. */
interface NativeStopResult {
  voice: DictationVoice;
}

/** What `audio_transcription_stop` returns; a Parakeet dictation's text is in
 * `dictation`, and a dictation's speech check verdict in `voice`. A Whisper
 * dictation's `words` says whether the text it already sent stands: `discard`
 * when the hold was silent and no word came from possible speech. */
interface OnDeviceStopResult {
  failure: string | null;
  dictation: OnDeviceDictationTranscript | null;
  voice: DictationVoice | null;
  words?: "keep" | "discard" | null;
}
type DictationTimingEvent = "start" | "complete" | "skipped";

const monotonicNow = (): number =>
  typeof performance !== "undefined" ? performance.now() : Date.now();

function logDictationTiming(
  target: VoiceSession,
  phase: DictationTimingPhase,
  event: DictationTimingEvent,
  atMs = monotonicNow(),
  startedAtMs?: number,
  details?: Record<string, unknown>,
): void {
  console.info(`[voice-dictation] timing ${phase}:${event}`, {
    kind: target.kind,
    phaseDurationMs:
      startedAtMs === undefined ? undefined : Math.round(atMs - startedAtMs),
    releaseToPhaseMs:
      target.releasedAtMs === undefined
        ? undefined
        : Math.round(atMs - target.releasedAtMs),
    ...details,
  });
}

function normalizedMediaDeviceId(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

function isPseudoMediaDeviceId(value: string | null | undefined): boolean {
  const id = normalizedMediaDeviceId(value).toLowerCase();
  return id === "default" || id === "communications";
}

function concreteMediaDeviceId(value: string | null | undefined): string {
  const id = normalizedMediaDeviceId(value);
  return id && !isPseudoMediaDeviceId(id) ? id : "";
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type SpeechRecognitionCtor = new () => SpeechRecognition;
function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function pickMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // ignore
    }
  }
  return "audio/webm";
}

// Pick the built-in MacBook microphone over any Bluetooth / external input.
// Bluetooth headsets force macOS into a tighter audio-session mode that
// pauses + glitches whatever's playing the moment we open getUserMedia,
// and we don't get the dictation experience right unless we sidestep that
// by always pinning to the built-in mic. Returns null when labels are
// empty (no prior permission grant) — the caller falls back to plain
// `audio: true` so the first-time grant prompt still goes through.
async function pickBuiltInMicId(): Promise<string | null> {
  try {
    if (!navigator.mediaDevices?.enumerateDevices) return null;
    const devices = await navigator.mediaDevices.enumerateDevices();
    const inputs = devices.filter(
      (d) => d.kind === "audioinput" && concreteMediaDeviceId(d.deviceId),
    );
    const isBuiltIn = (label: string) => {
      const l = label.toLowerCase();
      return (
        l.includes("macbook") ||
        l.includes("built-in") ||
        l.includes("built in") ||
        l.includes("internal microphone")
      );
    };
    const builtIn = inputs.find((d) => isBuiltIn(d.label));
    if (builtIn) return builtIn.deviceId;
    return null;
  } catch {
    return null;
  }
}

function setFlowState(
  state: FlowState,
  stage?: FlowProcessingStage,
  details: FlowStateDetails = {},
): void {
  const payload = {
    ...(state === "recording" ? { startedAtMs: Date.now() } : {}),
    state,
    stage,
    ...details,
  };
  latestFlowStatePayload = payload;
  emit("voice:state-change", payload).catch(() => {});
}

let latestFlowStatePayload: Record<string, unknown> = {
  state: "idle",
  runId: 0,
};

let lastStartPingAt = 0;

function playStartPing(): void {
  const now = Date.now();
  if (now - lastStartPingAt < 250) return;
  lastStartPingAt = now;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime;
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, start);
    osc.frequency.exponentialRampToValueAtTime(1174.66, start + 0.08);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.14);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 250);
  } catch {
    // Sound feedback is best-effort; the moving bars remain the visual cue.
  }
}

function newDictationHistoryId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `dictation_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function joinedTranscript(parts: string[], interim: string): string {
  return [...parts, interim].filter(Boolean).join(" ").trim();
}

function appendFinalTranscript(session: VoiceSession, text: string): void {
  const clean = text.trim();
  if (!clean) return;
  const committed = joinedTranscript(session.finalTranscriptParts, "");
  if (!committed) {
    session.finalTranscriptParts = [clean];
  } else if (clean === committed || clean.startsWith(`${committed} `)) {
    session.finalTranscriptParts = [clean];
  } else if (
    session.finalTranscriptParts[session.finalTranscriptParts.length - 1] !==
    clean
  ) {
    session.finalTranscriptParts.push(clean);
  }
  session.interimTranscript = "";
  session.browserTranscript = joinedTranscript(
    session.finalTranscriptParts,
    "",
  );
}

function setInterimTranscript(session: VoiceSession, text: string): void {
  session.interimTranscript = text.trim();
  session.browserTranscript = joinedTranscript(
    session.finalTranscriptParts,
    session.interimTranscript,
  );
}

function stopMeter(session: VoiceSession): void {
  if (session.raf != null) {
    cancelAnimationFrame(session.raf);
    session.raf = null;
  }
  session.audioContext?.close().catch(() => {});
  session.audioContext = null;
  session.analyser = null;
  emit("voice:audio-level", { level: 0, runId: session.runId }).catch(() => {});
}

function stopTracks(session: VoiceSession): void {
  if (!session.stream) return;
  session.stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // ignore
    }
  });
}

function startMeter(session: VoiceSession): void {
  if (!session.stream) return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(session.stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    session.audioContext = ctx;
    session.analyser = analyser;
    const data = new Uint8Array(analyser.fftSize);
    const tick = () => {
      if (!session.analyser) return;
      session.analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const value of data) {
        const centered = (value - 128) / 128;
        sum += centered * centered;
      }
      const rms = Math.sqrt(sum / data.length);
      const level = Math.min(1, rms * 4);
      emit("voice:audio-level", { level, runId: session.runId }).catch(
        () => {},
      );
      session.raf = requestAnimationFrame(tick);
    };
    session.raf = requestAnimationFrame(tick);
  } catch (err) {
    console.warn("[voice-dictation] audio meter unavailable", err);
  }
}

function startSyntheticMeter(session: VoiceSession): void {
  const tick = () => {
    if (
      session.cancelled ||
      session.stopping ||
      session.stream ||
      session.meterHasRealSignal
    ) {
      session.raf = null;
      return;
    }
    const t = (Date.now() - session.startedAt) / 1000;
    const level = 0.18 + 0.08 * Math.sin(t * 4);
    emit("voice:audio-level", {
      level,
      synthetic: true,
      runId: session.runId,
    }).catch(() => {});
    session.raf = requestAnimationFrame(tick);
  };
  session.raf = requestAnimationFrame(tick);
}

async function transcribe(
  serverUrl: string,
  chunks: Blob[],
  mimeType: string,
  providerPref: ServerVoiceProvider,
  controller: AbortController,
  instructions?: string,
  contextPack?: VoiceContextPack,
  language?: string,
): Promise<string> {
  const audioBlob = new Blob(chunks, { type: mimeType });
  const form = new FormData();
  const ext = mimeType.includes("mp4")
    ? "m4a"
    : mimeType.includes("ogg")
      ? "ogg"
      : "webm";
  form.append("audio", audioBlob, `voice.${ext}`);
  form.append("provider", providerPref);
  const trimmedInstructions = instructions?.trim();
  if (trimmedInstructions) {
    form.append("instructions", trimmedInstructions);
  }
  if (language) form.append("language", language);
  appendVoiceContext(form, contextPack);
  const timeout = window.setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(
      `${serverUrl.replace(/\/+$/, "")}/_agent-native/transcribe-voice`,
      {
        method: "POST",
        body: form,
        credentials: "include",
        headers: { "X-Agent-Native-CSRF": "1" },
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      const body = await res
        .json()
        .catch(() => ({ error: `HTTP ${res.status}` }));
      throw new Error(body?.error || `Transcription failed (${res.status})`);
    }
    const data = (await res.json()) as { text?: string };
    return (data.text ?? "").trim();
  } finally {
    window.clearTimeout(timeout);
  }
}

async function cleanupTranscript(
  serverUrl: string,
  text: string,
  providerPref: ServerVoiceProvider,
  signal: AbortSignal,
  instructions?: string,
  contextPack?: VoiceContextPack,
  language?: string,
): Promise<string> {
  const form = new FormData();
  form.append("text", text);
  form.append("provider", providerPref);
  const trimmedInstructions = instructions?.trim();
  if (trimmedInstructions) {
    form.append("instructions", trimmedInstructions);
  }
  if (language) form.append("language", language);
  appendVoiceContext(form, contextPack);

  const res = await fetch(
    `${serverUrl.replace(/\/+$/, "")}/_agent-native/transcribe-voice`,
    {
      method: "POST",
      body: form,
      credentials: "include",
      headers: { "X-Agent-Native-CSRF": "1" },
      signal,
    },
  );
  if (!res.ok) {
    const body = await res
      .json()
      .catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(body?.error || `Cleanup failed (${res.status})`);
  }
  const data = (await res.json()) as { text?: string };
  return (data.text ?? "").trim();
}

function appendVoiceContext(
  form: FormData,
  contextPack: VoiceContextPack | undefined,
): void {
  if (!contextPack) return;
  try {
    form.append("voiceContext", JSON.stringify(contextPack));
  } catch {
    /* best effort */
  }
}

export function installDesktopVoiceDictation(
  options: DesktopVoiceDictationOptions,
): () => void {
  let disposed = false;
  let session: VoiceSession | null = null;
  let lingeringSession: VoiceSession | null = null;
  let recoveryContext: DictationHistoryContext | null = null;
  const lifecycle = createVoiceDictationLifecycle();
  let serverUrl = options.serverUrl;
  let enabled = options.enabled;
  let shortcut = options.shortcut;
  let mode = options.mode;
  const engine = options.engine;
  const polish = options.polish;
  let micDeviceId = concreteMediaDeviceId(options.micDeviceId);
  let micDeviceLabel = options.micDeviceLabel ?? "";
  let instructions = options.instructions ?? "";
  let startInFlight = false;
  let startInFlightRunId: number | null = null;
  // A speech error for the run whose start hasn't answered yet, such as a
  // Whisper model that failed to load; the start ends the run on its answer.
  let startSpeechError: { runId: number; error: string } | null = null;
  let stopRequestedBeforeReady = false;
  let pendingHandsFreeTapAt: number | null = null;
  let handsFreeActive = false;
  // Which input holds the push-to-talk dictation, as the native start/stop
  // events say (see reduceDictationInput).
  let pressOwner: DictationPressOwner = "none";
  const dictationInput = (event: DictationInputEvent): DictationInputAction => {
    const next = reduceDictationInput(pressOwner, event, {
      handsFree: handsFreeActive,
    });
    pressOwner = next.owner;
    return next.action;
  };
  const HANDS_FREE_UPGRADE_WINDOW_MS = 400;
  // A hold shorter than this is a stray tap, which leaves no trace.
  const SHORT_TAP_MS = 300;
  // The mic stays open this long after release, so the end of the last word
  // is still recorded.
  const RELEASE_TAIL_MS = 200;
  // Apple Speech can send its final after the stop call has answered, so a
  // silent verdict waits this long for it. Its finals land within about
  // 150 ms of the stop.
  const NATIVE_FINAL_GRACE_MS = 300;
  // Whisper's stop answers once its last pass is done, but finals sent just
  // before can land after the answer.
  const WHISPER_STOP_SETTLE_MS = 250;
  // Whisper's stop gives up on its own: when the dictation began before its
  // model was ready, after up to 20 s for the load, then 4 s plus as long as
  // the recording runs to catch up (`whisper_speech.rs`). This only ends a
  // stop that never answers, so it allows that and a little more.
  const WHISPER_STOP_TIMEOUT_BASE_MS = 26_000;
  const unlistens: Array<() => void> = [];
  const registerListener = (listener: Promise<() => void>) => {
    listener
      .then((unlisten) => {
        if (disposed) {
          unlisten();
        } else {
          unlistens.push(unlisten);
        }
      })
      .catch(() => {});
  };

  // A hold shows nothing (flow bar, states, start sound) until it outlasts a
  // stray tap, so a tap leaves no trace. Capture starts at once regardless.
  let quietRun: {
    runId: number;
    timer: number;
    held: [FlowState, FlowProcessingStage | undefined, FlowStateDetails];
    ping: boolean;
  } | null = null;

  const showFlowState = (
    state: FlowState,
    stage: FlowProcessingStage | undefined,
    details: FlowStateDetails & { runId: number },
  ) => {
    if (quietRun?.runId === details.runId) {
      quietRun.held = [
        state,
        stage,
        state === "recording"
          ? { startedAtMs: Date.now(), ...details }
          : details,
      ];
      return;
    }
    setFlowState(state, stage, details);
  };

  const beginQuietRun = (runId: number) => {
    quietRun = {
      runId,
      timer: window.setTimeout(() => revealRun(runId), SHORT_TAP_MS),
      held: ["processing", "initializing", { runId }],
      ping: false,
    };
  };

  // Ends a run's quiet start without showing anything.
  const dropQuietRun = (runId: number) => {
    if (quietRun?.runId !== runId) return;
    window.clearTimeout(quietRun.timer);
    quietRun = null;
  };

  const revealRun = (runId: number) => {
    const held = quietRun;
    if (held?.runId !== runId) return;
    dropQuietRun(runId);
    if (disposed || !lifecycle.isActive(runId)) return;
    void invoke("show_flow_bar").catch(() => {});
    setFlowState(...held.held);
    if (held.ping) playStartPing();
  };

  const transitionRun = (
    runId: number,
    phase: Exclude<
      DictationLifecyclePhase,
      "completed" | "copied" | "cancelled" | "failed"
    >,
    state: FlowState,
    stage?: FlowProcessingStage,
    details: Omit<FlowStateDetails, "runId"> = {},
  ): boolean => {
    if (!lifecycle.transition(runId, phase)) return false;
    showFlowState(state, stage, { ...details, runId });
    return true;
  };

  const enterRecordingState = (runId: number): boolean => {
    const entered = transitionRun(runId, "capturing", "recording");
    if (!entered) return false;
    if (quietRun?.runId === runId) {
      quietRun.ping = true;
    } else {
      playStartPing();
    }
    return true;
  };

  const dismissRunAfter = (runId: number, delayMs: number) => {
    window.setTimeout(() => {
      if (disposed || !lifecycle.isLatest(runId) || lifecycle.isBusy()) return;
      setFlowState("idle", undefined, { runId });
      invoke("hide_flow_bar").catch(() => {});
    }, delayMs);
  };

  const finishRun = (
    runId: number,
    state: "complete" | "copied" | "cancelled" | "error",
    details: Omit<FlowStateDetails, "runId"> = {},
    dismissAfterMs?: number,
  ): boolean => {
    const phase =
      state === "complete" ? "completed" : state === "error" ? "failed" : state;
    if (!lifecycle.finish(runId, phase)) return false;
    if (quietRun?.runId === runId) {
      dropQuietRun(runId);
      // An error is worth showing however short the hold; a cancel is not.
      if (state !== "error") return true;
      void invoke("show_flow_bar").catch(() => {});
    }
    setFlowState(state, undefined, { ...details, runId });
    if (dismissAfterMs !== undefined) {
      dismissRunAfter(runId, dismissAfterMs);
    } else if (state === "error" && details.recoverable !== true) {
      dismissRunAfter(runId, 2_000);
    }
    return true;
  };

  const failRun = (
    runId: number,
    failure: DictationFailure,
    details: Omit<FlowStateDetails, "runId" | "failure"> = {},
  ) => finishRun(runId, "error", { ...details, failure });

  const isRunActive = (target: VoiceSession): boolean =>
    !disposed && !target.cancelled && lifecycle.isActive(target.runId);

  const isPermissionError = (error: unknown): boolean => {
    const name = (error as { name?: string } | null)?.name?.toLowerCase();
    const message = String(error).toLowerCase();
    return (
      name === "notallowederror" ||
      name === "permissiondeniederror" ||
      message.includes("permission") ||
      message.includes("not allowed") ||
      message.includes("not authorized") ||
      message.includes("authorization")
    );
  };

  const microphoneFailure = (error: unknown): DictationFailure => {
    const message = String(error).toLowerCase();
    if (message.includes("speech-engine-busy-meeting")) {
      return "meeting-capture-active";
    }
    return isPermissionError(error) ? "permission" : "microphone-unavailable";
  };

  const recognitionFailure = (error: string): DictationEmptyFailure => {
    switch (error) {
      case "not-allowed":
      case "service-not-allowed":
        return "permission";
      case "audio-capture":
        return "microphone-unavailable";
      case "no-speech":
        return "no-speech";
      default:
        return "provider";
    }
  };

  const speechFailure = (error: string): DictationFailure => {
    const message = error.toLowerCase();
    if (message.includes("speech-engine-busy-meeting")) {
      return "meeting-capture-active";
    }
    if (
      message.includes("no-speech") ||
      message.includes("no speech") ||
      message.includes("no usable speech")
    ) {
      return "no-speech";
    }
    if (message.includes("permission") || message.includes("authoriz")) {
      return "permission";
    }
    if (message.includes("not allowed") || message.includes("denied")) {
      return "permission";
    }
    if (message.includes("microphone") || message.includes("audio capture")) {
      return "microphone-unavailable";
    }
    return "provider";
  };

  const setHandsFreeActive = (active: boolean) => {
    if (handsFreeActive === active) return;
    handsFreeActive = active;
    invoke("set_dictation_escape_active", { active }).catch((err) => {
      console.warn(
        "[voice-dictation] set_dictation_escape_active failed:",
        err,
      );
    });
  };

  const acceptsShortcut = (source: VoiceShortcutSource | undefined) => {
    if (source === "link" || source === "link-hands-free") return true;
    if (!source) return shortcut === "both";
    if (shortcut === "both") return true;
    return source === shortcut;
  };

  const resolveProvider = () =>
    resolveDictationRoute(
      { engine, polish },
      {
        isMac: isMacPlatform(),
        hasBrowserSpeech: getSpeechRecognitionCtor() !== null,
      },
    );

  const releaseStart = (runId: number) => {
    if (startInFlightRunId !== runId) return;
    startInFlightRunId = null;
    startInFlight = false;
    stopRequestedBeforeReady = false;
  };

  const cleanup = (target: VoiceSession | null = null, hide = true) => {
    if (target) {
      stopMeter(target);
      stopTracks(target);
    }
    if (target) {
      if (session !== target && lingeringSession !== target) return;
      if (session === target) session = null;
      if (lingeringSession === target) lingeringSession = null;
      if (target.starting) {
        stopRequestedBeforeReady = true;
      }
      if (lifecycle.isActive(target.runId))
        finishRun(target.runId, "cancelled", {}, 700);
      releaseStart(target.runId);
      return;
    }
    const startingRunId = startInFlightRunId;
    if (startingRunId !== null) releaseStart(startingRunId);
    const runId = lifecycle.snapshot()?.runId;
    setFlowState("idle", undefined, { runId });
    if (hide) invoke("hide_flow_bar").catch(() => {});
  };

  // A stray tap ends without the cancelled chip, an error or history.
  const endShortTap = (runId: number) => {
    dropQuietRun(runId);
    if (!lifecycle.finish(runId, "cancelled")) return;
    setFlowState("idle", undefined, { runId });
    invoke("hide_flow_bar").catch(() => {});
  };

  // Drops what the engine recorded, for a run that ends before it was told
  // to stop.
  const discardEngineRecording = (target: VoiceSession, context: string) => {
    if (target.kind === "native") {
      invoke("native_speech_cancel", {
        owner: "dictation",
        runId: target.runId,
      }).catch((err) => {
        console.warn(
          `[voice-dictation] native_speech_cancel (${context}) failed:`,
          err,
        );
      });
    } else if (target.kind === "whisper" || target.kind === "parakeet") {
      invoke("audio_transcription_stop", {
        owner: "dictation",
        runId: target.runId,
        discard: true,
      }).catch((err) => {
        console.warn(
          `[voice-dictation] audio_transcription_stop (${context}) failed:`,
          err,
        );
      });
    }
  };

  // Ends a dictation whose engine failed before it heard any words.
  const failSpeechErrorWithoutText = (
    target: VoiceSession,
    runId: number,
    error: string,
  ) => {
    setHandsFreeActive(false);
    // A Whisper dictation whose model failed to load has closed its own
    // mic; this ends whatever else of it is left.
    if (target.kind === "whisper") {
      discardEngineRecording(target, "speech error");
    }
    failRun(runId, speechFailure(error));
    cleanup(target);
  };

  // True when the release tail was still running, so the engine still
  // records and has to be told to drop it.
  const clearReleaseTail = (target: VoiceSession): boolean => {
    if (target.releaseTailTimer === undefined) return false;
    window.clearTimeout(target.releaseTailTimer);
    target.releaseTailTimer = undefined;
    return true;
  };

  const abortPendingStart = (runId: number, shortTap = false) => {
    if (shortTap) {
      endShortTap(runId);
    } else {
      finishRun(runId, "cancelled", {}, 700);
    }
    releaseStart(runId);
    void invoke("native_speech_cancel", {
      owner: "dictation",
      runId,
    }).catch((err) => {
      console.warn(
        "[voice-dictation] pending native start cancel failed:",
        err,
      );
    });
    void invoke("audio_transcription_stop", {
      owner: "dictation",
      runId,
      discard: true,
    }).catch((err) => {
      console.warn(
        "[voice-dictation] pending on-device start cancel failed:",
        err,
      );
    });
  };

  const start = async (triggerSource?: VoiceShortcutSource) => {
    if (disposed || !enabled || recoveryContext) return;
    const waitStart = Date.now();
    while (
      !disposed &&
      (startInFlight || (session && session.stopping)) &&
      Date.now() - waitStart < 800
    ) {
      await new Promise((r) => window.setTimeout(r, 30));
    }
    if (disposed || session || startInFlight) return;

    let runId: number | null;
    try {
      runId = lifecycle.begin();
    } catch (error) {
      console.error("[voice-dictation] could not allocate a run ID:", error);
      void invoke("show_flow_bar").catch(() => {});
      setFlowState("error", undefined, {
        runId: lifecycle.snapshot()?.runId ?? Date.now() * 1_024,
        failure: "provider",
      });
      return;
    }
    if (runId === null) {
      const activeRun = lifecycle.snapshot();
      if (activeRun && latestFlowStatePayload.runId === activeRun.runId) {
        const busyPayload = {
          ...latestFlowStatePayload,
          busyAcknowledgement: true,
        };
        latestFlowStatePayload = busyPayload;
        void invoke("show_flow_bar").catch(() => {});
        emit("voice:state-change", busyPayload).catch(() => {});
      }
      return;
    }

    startInFlight = true;
    startInFlightRunId = runId;
    startSpeechError = null;
    stopRequestedBeforeReady = false;
    // A push link is push-to-talk whatever the key's mode setting is.
    if (
      (mode === "push-to-talk" || triggerSource === "link") &&
      !handsFreeActive
    ) {
      beginQuietRun(runId);
    } else {
      setFlowState("processing", "initializing", { runId });
      void invoke("show_flow_bar").catch(() => {});
    }

    try {
      const resolved = resolveProvider();
      if (disposed || stopRequestedBeforeReady || !lifecycle.isActive(runId)) {
        abortPendingStart(runId);
        return;
      }
      switch (resolved.kind) {
        case "server":
          await startServer(runId, resolved.providerPref, triggerSource);
          break;
        case "browser":
          await startBrowser(runId, resolved.cleanupProvider, triggerSource);
          break;
        case "native":
          await startNative(runId, resolved.cleanupProvider, triggerSource);
          break;
        case "whisper":
          await startOnDevice(
            "whisper",
            runId,
            resolved.cleanupProvider,
            triggerSource,
          );
          break;
        case "parakeet":
          await startOnDevice(
            "parakeet",
            runId,
            resolved.cleanupProvider,
            triggerSource,
          );
          break;
        default: {
          const unrouted: never = resolved;
          throw new Error(`No dictation start path for ${String(unrouted)}`);
        }
      }
    } catch (err) {
      console.error("[voice-dictation] start failed", err);
      releaseStart(runId);
      if (!lifecycle.isActive(runId)) return;
      setHandsFreeActive(false);
      failRun(runId, microphoneFailure(err));
    }
  };

  const dictationHistorySource = (
    triggerSource: VoiceShortcutSource | undefined,
  ): "fn-hold" | "cmd-shift-space" | "custom" | "other" => {
    if (triggerSource === "fn") return "fn-hold";
    if (
      triggerSource === "cmd-shift-space" ||
      triggerSource === "ctrl-shift-space"
    ) {
      return "cmd-shift-space";
    }
    if (triggerSource === "custom") return "custom";
    return "other";
  };

  const saveDictationHistory = (
    target: DictationHistoryContext,
    fullText: string,
    cleanedText: string | null,
  ): Promise<void> => {
    if (target.historySaved) return Promise.resolve();
    if (target.historySavePromise) return target.historySavePromise;
    if (target.historyFullText === undefined) {
      target.historyFullText = fullText;
      target.historyCleanedText = cleanedText;
    }
    const stableFullText = target.historyFullText;
    const save = async () => {
      await saveDictationHistoryRequest({
        url: `${serverUrl.replace(/\/+$/, "")}/_agent-native/actions/create-dictation`,
        id: target.historyId,
        body: {
          id: target.historyId,
          fullText: stableFullText,
          cleanedText: target.historyCleanedText ?? null,
          durationMs: Math.max(0, Date.now() - target.startedAt),
          source: dictationHistorySource(target.triggerSource),
        },
      });
      target.historySaved = true;
    };
    const pending = save().finally(() => {
      if (target.historySavePromise === pending) {
        target.historySavePromise = null;
      }
    });
    target.historySavePromise = pending;
    return pending;
  };

  const rememberHistoryRecovery = (target: VoiceSession) => {
    recoveryContext = {
      runId: target.runId,
      historyId: target.historyId,
      startedAt: target.startedAt,
      triggerSource: target.triggerSource,
      historyFullText: target.historyFullText,
      historyCleanedText: target.historyCleanedText,
      historySaved: target.historySaved,
      terminalFailure: target.terminalFailure,
      insertionOutcome: target.insertionOutcome,
    };
  };

  const completeText = (
    rawText: string,
    target: VoiceSession,
  ): Promise<DictationFinalizationResult> => {
    if (target.finalizationPromise) return target.finalizationPromise;
    const completion = (async () => {
      const cleanupController = new AbortController();
      target.transcribeAbort = cleanupController;
      const cleanupStartedAtMs = monotonicNow();
      const result = await finalizeDictationText({
        rawText,
        cancelled: () =>
          target.cancelled || disposed || !lifecycle.isActive(target.runId),
        emptyFailure: target.recognitionFailure,
        signal: cleanupController.signal,
        cleanup: target.cleanupProvider
          ? async (text, signal) => {
              const contextPack = await buildDesktopVoiceContextPack();
              return cleanupTranscript(
                serverUrl,
                text,
                target.cleanupProvider as ServerVoiceProvider,
                signal,
                instructions,
                contextPack,
                dictationLanguage(),
              );
            }
          : undefined,
        insert: async (text) => {
          const pasteStartedAtMs = monotonicNow();
          const insertionResult = await invoke<unknown>(
            "complete_voice_dictation",
            { text },
          );
          if (
            insertionResult !== "inserted" &&
            insertionResult !== "inserted-and-copied" &&
            insertionResult !== "copied"
          ) {
            throw new Error("The insertion action returned an unknown result.");
          }
          try {
            recordPasteForLearn(text);
          } catch (err) {
            console.warn("[voice-dictation] vocab learn-monitor failed:", err);
          }
          logDictationTiming(
            target,
            "paste",
            "complete",
            monotonicNow(),
            pasteStartedAtMs,
            { textLength: text.length, outcome: insertionResult },
          );
          return insertionResult;
        },
        copy: async (text) => {
          try {
            await invoke("copy_voice_dictation", { text });
          } catch {
            await writeText(text);
          }
        },
        onInsertion: (insertion) => {
          target.insertionOutcome = insertion;
        },
        saveHistory: (original, cleaned) =>
          saveDictationHistory(target, original, cleaned),
        applyBacktrack,
        onStage: (stage: DictationFinalizationStage) => {
          target.finalizationStage = stage;
          if (stage === "cleaning") {
            logDictationTiming(
              target,
              "cleanup",
              "start",
              cleanupStartedAtMs,
              undefined,
              { provider: target.cleanupProvider },
            );
            transitionRun(target.runId, "processing", "processing", "cleaning");
            return;
          }
          if (stage === "pasting") {
            logDictationTiming(target, "cleanup", "skipped", monotonicNow());
            transitionRun(target.runId, "inserting", "processing", "pasting");
            return;
          }
          transitionRun(
            target.runId,
            "saving-history",
            "processing",
            "saving-history",
          );
        },
      });
      target.transcribeAbort = null;
      if (target.cleanupProvider) {
        logDictationTiming(
          target,
          "cleanup",
          "complete",
          monotonicNow(),
          cleanupStartedAtMs,
          { outcome: result.kind === "completed" ? "completed" : "fallback" },
        );
      }
      if (result.kind === "cancelled") {
        finishRun(target.runId, "cancelled", {}, 700);
        return result;
      }
      if (result.kind === "failed") {
        if (result.failure === "paste" || result.failure === "history-save") {
          target.terminalFailure = result.failure;
          if (result.failure === "history-save" || !result.historySaved) {
            rememberHistoryRecovery(target);
          } else {
            recoveryContext = null;
          }
          failRun(target.runId, result.failure, {
            recoverable: result.recoverable,
            insertion: result.insertion,
            historySaved: result.historySaved,
            retryHistory: !result.historySaved,
            cleanupFailed: result.cleanupFailed,
            backtrackFailed: result.backtrackFailed,
            transcript: result.transcript,
            originalTranscript: result.originalTranscript,
          });
        } else {
          failRun(target.runId, result.failure);
        }
        return result;
      }
      finishRun(
        target.runId,
        result.insertion === "copied" ? "copied" : "complete",
        {
          insertion: result.insertion,
          historySaved: true,
          cleanupFailed: result.cleanupFailed,
          backtrackFailed: result.backtrackFailed,
          engineFallback: target.engineFallback,
        },
        result.insertion !== "inserted" || target.engineFallback
          ? 1_800
          : 1_200,
      );
      return result;
    })();
    target.finalizationPromise = completion;
    return completion;
  };

  const selectedMicConstraints = (): MediaStreamConstraints | null => {
    const deviceId = concreteMediaDeviceId(micDeviceId);
    return deviceId
      ? {
          audio: { deviceId: { exact: deviceId } },
          video: false,
        }
      : null;
  };

  const preferredMicConstraints = async (): Promise<MediaStreamConstraints> => {
    const selected = selectedMicConstraints();
    if (selected) return selected;

    const builtInId = await pickBuiltInMicId();
    return builtInId
      ? { audio: { deviceId: { exact: builtInId } }, video: false }
      : { audio: true, video: false };
  };

  const hasSelectedMic = (): boolean =>
    Boolean(concreteMediaDeviceId(micDeviceId));

  const withSelectedMicFallback = async <T>(
    label: string,
    isLive: () => boolean,
    start: (useSelectedMic: boolean) => Promise<T>,
    prepareRetry?: () => Promise<unknown>,
  ): Promise<T> => {
    try {
      return await start(true);
    } catch (err) {
      if (
        !hasSelectedMic() ||
        !isUnavailableSelectedMicrophoneError(err) ||
        !isLive()
      ) {
        throw err;
      }
      console.warn(
        `[voice-dictation] ${label}: selected microphone is unavailable; retrying with the macOS default input:`,
        err,
      );
      await prepareRetry?.();
      if (!isLive()) throw err;
      return start(false);
    }
  };

  const getUserMediaWithFallback = async (
    runId: number,
  ): Promise<MediaStream> => {
    const isLive = () => !disposed && lifecycle.isActive(runId);
    try {
      return await navigator.mediaDevices.getUserMedia(
        await preferredMicConstraints(),
      );
    } catch (err) {
      if (!hasSelectedMic() || !isMediaConstraintFailure(err) || !isLive()) {
        throw err;
      }
      console.warn(
        "[voice-dictation] getUserMedia: selected microphone is unavailable; retrying with the default input:",
        err,
      );
      const builtInId = await pickBuiltInMicId();
      if (!isLive()) throw err;
      return navigator.mediaDevices.getUserMedia(
        builtInId
          ? { audio: { deviceId: { exact: builtInId } }, video: false }
          : { audio: true, video: false },
      );
    }
  };

  const nativeSpeechArgs = (runId: number, useSelectedMic = true) => ({
    locale: navigator.language || "en-US",
    micDeviceId: useSelectedMic
      ? concreteMediaDeviceId(micDeviceId) || null
      : null,
    micDeviceLabel: useSelectedMic ? micDeviceLabel || null : null,
    owner: "dictation",
    runId,
  });

  const dictationLanguage = (): string | undefined =>
    (navigator.language || "en-US").slice(0, 8);

  const buildDesktopVoiceContextPack = async (): Promise<
    VoiceContextPack | undefined
  > => {
    const vocabulary = await loadVocabulary();
    // Polish runs without learned terms until the vocabulary loads.
    const entries = vocabulary.status === "loaded" ? vocabulary.entries : [];
    const terms = entries.map((entry) => ({
      term: entry.term,
      replacement: entry.replacement,
      confidence: entry.confidence,
      source: "learned-correction",
      scope: "user",
    }));
    const snippets: NonNullable<VoiceContextPack["snippets"]> = [
      { label: "Target surface", value: "Desktop dictation paste" },
    ];
    if (micDeviceLabel) {
      snippets.push({ label: "Microphone", value: micDeviceLabel });
    }
    if (instructions.trim()) {
      snippets.push({
        label: "Saved voice instructions",
        value: instructions.trim().slice(0, 1200),
      });
    }
    return {
      surface: "clips-desktop",
      mode: "dictation",
      snippets,
      terms,
      metadata: {
        provider: polish === "off" ? engine : polish,
        locale: navigator.language || "en-US",
        micDeviceLabel: micDeviceLabel || null,
      },
    };
  };

  const startServer = async (
    runId: number,
    providerPref: ServerVoiceProvider,
    triggerSource?: VoiceShortcutSource,
  ) => {
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      console.error("[voice-dictation] MediaRecorder unavailable");
      releaseStart(runId);
      failRun(runId, "microphone-unavailable");
      return;
    }
    let stream: MediaStream | null = null;
    try {
      console.log("[voice-dictation] startServer:", providerPref);
      if (disposed || !lifecycle.isActive(runId) || stopRequestedBeforeReady) {
        abortPendingStart(runId);
        return;
      }
      stream = await getUserMediaWithFallback(runId);
      if (disposed || stopRequestedBeforeReady || !lifecycle.isActive(runId)) {
        stream.getTracks().forEach((track) => track.stop());
        abortPendingStart(runId);
        return;
      }
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(stream, { mimeType });
      const next: VoiceSession = {
        runId,
        kind: "server",
        stream,
        recorder,
        chunks: [],
        audioContext: null,
        analyser: null,
        raf: null,
        mimeType: recorder.mimeType || mimeType,
        recognition: null,
        browserTranscript: "",
        finalTranscriptParts: [],
        interimTranscript: "",
        lastResultAt: 0,
        triggerSource,
        startedAt: Date.now(),
        stopping: false,
        transcribeAbort: null,
        cancelled: false,
        cleanupProvider: null,
        historyId: newDictationHistoryId(),
      };
      session = next;
      releaseStart(runId);
      recorder.ondataavailable = (event) => {
        if (event.data?.size) next.chunks.push(event.data);
      };
      recorder.onstop = async () => {
        stopMeter(next);
        stopTracks(next);
        if (session === next) session = null;
        releaseStart(runId);
        if (!isRunActive(next)) {
          cleanup(next);
          return;
        }
        lingeringSession = next;
        if (!next.chunks.length) {
          failRun(runId, "no-speech");
          if (lingeringSession === next) lingeringSession = null;
          return;
        }
        transitionRun(runId, "finalizing", "processing", "finalizing");
        const controller = new AbortController();
        next.transcribeAbort = controller;
        try {
          transitionRun(runId, "transcribing", "processing", "transcribing");
          const contextPack = await buildDesktopVoiceContextPack();
          if (!isRunActive(next)) return;
          const text = await transcribe(
            serverUrl,
            next.chunks,
            next.mimeType,
            providerPref,
            controller,
            instructions,
            contextPack,
            dictationLanguage(),
          );
          if (!isRunActive(next)) return;
          logDictationTiming(
            next,
            "finalization",
            "complete",
            monotonicNow(),
            undefined,
            {
              textLength: text.length,
              reason: "server-transcription",
            },
          );
          transitionRun(runId, "finalizing", "processing", "finalizing");
          await completeText(text, next);
        } catch (err) {
          if (next.cancelled || disposed || !lifecycle.isActive(runId)) {
            cleanup(next);
            return;
          }
          const message = err instanceof Error ? err.message : String(err);
          console.error("[voice-dictation] transcription failed:", message);
          failRun(runId, "provider");
          cleanup(next);
        } finally {
          next.transcribeAbort = null;
          if (session === next) session = null;
          if (lingeringSession === next) lingeringSession = null;
        }
      };
      startMeter(next);
      try {
        recorder.start();
      } catch (err) {
        stopMeter(next);
        throw err;
      }
      next.starting = false;
      releaseStart(runId);
      if (!enterRecordingState(runId)) {
        cleanup(next);
        return;
      }
      if (stopRequestedBeforeReady) {
        stop();
      }
    } catch (err) {
      console.error("[voice-dictation] startServer failed", err);
      stream?.getTracks().forEach((track) => track.stop());
      releaseStart(runId);
      if (session?.runId === runId) session = null;
      if (disposed || !lifecycle.isActive(runId)) return;
      setHandsFreeActive(false);
      failRun(runId, microphoneFailure(err));
    }
  };

  const startNative = async (
    runId: number,
    cleanupProvider?: ServerVoiceProvider,
    triggerSource?: VoiceShortcutSource,
    engineFallback?: ParakeetUnavailableReason,
  ) => {
    console.log("[voice-dictation] startNative: invoke native_speech_start");
    try {
      if (disposed || stopRequestedBeforeReady || !lifecycle.isActive(runId)) {
        abortPendingStart(runId);
        return;
      }
      emit("voice:partial-transcript", { text: "", runId }).catch(() => {});
      const next: VoiceSession = {
        runId,
        kind: "native",
        stream: null,
        recorder: null,
        chunks: [],
        audioContext: null,
        analyser: null,
        raf: null,
        mimeType: "",
        recognition: null,
        browserTranscript: "",
        finalTranscriptParts: [],
        interimTranscript: "",
        lastResultAt: 0,
        triggerSource,
        startedAt: Date.now(),
        stopping: false,
        starting: true,
        transcribeAbort: null,
        cancelled: false,
        cleanupProvider: cleanupProvider ?? null,
        historyId: newDictationHistoryId(),
        engineFallback,
      };
      session = next;
      try {
        const vocabulary = currentVocabulary();
        const contextualStrings =
          vocabulary.status === "loaded"
            ? vocabulary.entries.map((v) => v.replacement)
            : [];
        await invoke("native_speech_set_vocabulary", {
          strings: contextualStrings,
        }).catch(() => {});
        if (!isRunActive(next) || stopRequestedBeforeReady) {
          abortPendingStart(runId);
          cleanup(next);
          return;
        }
        await withSelectedMicFallback(
          "native speech",
          () => isRunActive(next),
          (useSelectedMic) =>
            invoke(
              "native_speech_start",
              nativeSpeechArgs(runId, useSelectedMic),
            ),
          () =>
            invoke("native_speech_set_vocabulary", {
              strings: contextualStrings,
            }).catch(() => {}),
        );
        if (!isRunActive(next)) {
          await invoke("native_speech_cancel", {
            owner: "dictation",
            runId,
          }).catch(() => {});
          abortPendingStart(runId);
          return;
        }
        next.starting = false;
        releaseStart(runId);
        if (!enterRecordingState(runId)) {
          invoke("native_speech_cancel", { owner: "dictation", runId }).catch(
            () => {},
          );
          cleanup(next);
          return;
        }
        console.log(
          `[voice-dictation] native_speech_start ok (vocab=${vocabulary.status}:${contextualStrings.length})`,
        );
        startSyntheticMeter(next);
      } catch (err) {
        console.error("[voice-dictation] native_speech_start failed:", err);
        if (session === next) session = null;
        if (lingeringSession === next) lingeringSession = null;
        throw err;
      }
      if (stopRequestedBeforeReady) {
        stop();
      }
    } catch (err) {
      console.error("[voice-dictation] startNative failed", err);
      const wasStopRequested = stopRequestedBeforeReady;
      releaseStart(runId);
      if (session?.runId === runId) session = null;
      if (lingeringSession?.runId === runId) lingeringSession = null;
      if (!lifecycle.isActive(runId)) return;
      // Clear the hands-free flag alongside session so a failed
      // native start (mic permission denial, engine-busy) can't wedge every
      // future press into a no-op stop() branch.
      setHandsFreeActive(false);
      if (
        String(err).includes("unavailable in tauri dev") &&
        !disposed &&
        !wasStopRequested &&
        lifecycle.isActive(runId)
      ) {
        console.warn(
          "[voice-dictation] native Speech is unavailable in tauri dev; falling back to local Whisper",
        );
        await startOnDevice("whisper", runId, cleanupProvider, triggerSource);
        return;
      }
      if (lifecycle.isActive(runId)) {
        failRun(runId, speechFailure(String(err)));
      }
    }
  };

  const startOnDevice = async (
    engine: "whisper" | "parakeet",
    runId: number,
    cleanupProvider?: ServerVoiceProvider,
    triggerSource?: VoiceShortcutSource,
  ) => {
    console.log(
      `[voice-dictation] start ${engine}: invoke audio_transcription_start`,
    );
    try {
      try {
        await withSelectedMicFallback(
          `${engine} capture`,
          () => !disposed && lifecycle.isActive(runId),
          (useSelectedMic) =>
            invoke("audio_transcription_start", {
              meetingId: null,
              locale: navigator.language || "en-US",
              micDeviceId: useSelectedMic
                ? concreteMediaDeviceId(micDeviceId) || null
                : null,
              micDeviceLabel: useSelectedMic ? micDeviceLabel || null : null,
              captureSystem: false,
              owner: "dictation",
              runId,
              engine,
            }),
        );
      } catch (err) {
        // Parakeet can't take this dictation (downloading, loading, busy or
        // failed); Apple Speech covers it while Parakeet recovers.
        const unavailable =
          engine === "parakeet" ? parakeetUnavailableReason(err) : null;
        if (
          unavailable &&
          !disposed &&
          !stopRequestedBeforeReady &&
          lifecycle.isActive(runId)
        ) {
          console.info(
            `[voice-dictation] Parakeet ${unavailable}; dictating with Apple Speech`,
          );
          await startNative(runId, cleanupProvider, triggerSource, unavailable);
          return;
        }
        throw err;
      }
      console.log("[voice-dictation] audio_transcription_start ok");
      if (disposed || stopRequestedBeforeReady || !lifecycle.isActive(runId)) {
        invoke("audio_transcription_stop", {
          owner: "dictation",
          runId,
          discard: true,
        }).catch(() => {});
        abortPendingStart(runId);
        return;
      }
      emit("voice:partial-transcript", { text: "", runId }).catch(() => {});
      const next: VoiceSession = {
        runId,
        kind: engine,
        stream: null,
        recorder: null,
        chunks: [],
        audioContext: null,
        analyser: null,
        raf: null,
        mimeType: "",
        recognition: null,
        browserTranscript: "",
        finalTranscriptParts: [],
        interimTranscript: "",
        lastResultAt: 0,
        triggerSource,
        startedAt: Date.now(),
        stopping: false,
        transcribeAbort: null,
        cancelled: false,
        cleanupProvider: cleanupProvider ?? null,
        historyId: newDictationHistoryId(),
      };
      session = next;
      releaseStart(runId);
      if (engine === "whisper" && startSpeechError?.runId === runId) {
        const { error } = startSpeechError;
        startSpeechError = null;
        failSpeechErrorWithoutText(next, runId, error);
        return;
      }
      if (!enterRecordingState(runId)) {
        invoke("audio_transcription_stop", {
          owner: "dictation",
          runId,
          discard: true,
        }).catch(() => {});
        cleanup(next);
        return;
      }
      startSyntheticMeter(next);
      if (stopRequestedBeforeReady) {
        stop();
      }
    } catch (err) {
      console.error(`[voice-dictation] start ${engine} failed`, err);
      releaseStart(runId);
      if (session?.runId === runId) session = null;
      if (!lifecycle.isActive(runId)) return;
      setHandsFreeActive(false);
      if (lifecycle.isActive(runId)) {
        failRun(runId, speechFailure(String(err)));
      }
    }
  };

  const startBrowser = async (
    runId: number,
    cleanupProvider?: ServerVoiceProvider,
    triggerSource?: VoiceShortcutSource,
  ) => {
    console.log("[voice-dictation] startBrowser: opening mic + recognition");
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      console.error(
        "[voice-dictation] webkitSpeechRecognition unavailable — falling back to server",
      );
      await startServer(runId, "auto", triggerSource);
      return;
    }
    try {
      if (disposed || stopRequestedBeforeReady || !lifecycle.isActive(runId)) {
        abortPendingStart(runId);
        return;
      }
      emit("voice:partial-transcript", { text: "", runId }).catch(() => {});
      const recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || "en-US";
      recognition.maxAlternatives = 1;
      const next: VoiceSession = {
        runId,
        kind: "browser",
        stream: null,
        recorder: null,
        chunks: [],
        audioContext: null,
        analyser: null,
        raf: null,
        mimeType: "",
        recognition,
        browserTranscript: "",
        finalTranscriptParts: [],
        interimTranscript: "",
        lastResultAt: 0,
        triggerSource,
        startedAt: Date.now(),
        stopping: false,
        transcribeAbort: null,
        cancelled: false,
        cleanupProvider: cleanupProvider ?? null,
        historyId: newDictationHistoryId(),
      };
      (recognition as unknown as { onstart: (() => void) | null }).onstart =
        () => console.log("[voice-dictation] recognition.onstart");
      (
        recognition as unknown as { onaudiostart: (() => void) | null }
      ).onaudiostart = () => {
        console.log("[voice-dictation] recognition.onaudiostart");
        console.log("[voice-dictation] requesting parallel mic for live meter");
        navigator.mediaDevices
          .getUserMedia(
            selectedMicConstraints() ?? { audio: true, video: false },
          )
          .then((meterStream) => {
            if (next.cancelled || session !== next) {
              meterStream.getTracks().forEach((t) => t.stop());
              return;
            }
            next.stream = meterStream;
            startMeter(next);
            console.log(
              "[voice-dictation] meter mic ready (browser):",
              meterStream.getAudioTracks()[0]?.label || "unlabeled",
            );
          })
          .catch((err) => {
            console.warn(
              `[voice-dictation] browser parallel mic failed (${(err as Error)?.name ?? "Error"}): ${(err as Error)?.message ?? err} — synthetic meter stays`,
            );
          });
      };
      (
        recognition as unknown as { onspeechstart: (() => void) | null }
      ).onspeechstart = () =>
        console.log("[voice-dictation] recognition.onspeechstart");
      recognition.onresult = (ev) => {
        next.lastResultAt = Date.now();
        let finalSoFar = "";
        let interim = "";
        for (let i = 0; i < ev.results.length; i++) {
          const r = ev.results[i];
          if (r.isFinal) {
            finalSoFar += r[0].transcript;
          } else {
            interim += r[0].transcript;
          }
        }
        next.browserTranscript = (finalSoFar + interim).trim();
      };
      recognition.onerror = (ev) => {
        if (ev.error !== "no-speech" && ev.error !== "aborted") {
          console.warn("[voice-dictation] recognition error:", ev.error);
        } else {
          console.log(
            "[voice-dictation] recognition error (benign):",
            ev.error,
          );
        }
        if (ev.error !== "aborted") {
          next.recognitionFailure = recognitionFailure(ev.error);
        }
      };
      recognition.onend = async () => {
        if (next.browserFinalizationStarted) return;
        next.browserFinalizationStarted = true;
        console.log("[voice-dictation] recognition.onend");
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        stopMeter(next);
        stopTracks(next);
        if (session === next) session = null;
        const text = next.browserTranscript.trim();
        if (disposed || next.cancelled || !lifecycle.isActive(runId)) {
          emit("voice:partial-transcript", { text: "", runId }).catch(() => {});
          cleanup(next);
          return;
        }
        lingeringSession = next;
        try {
          transitionRun(runId, "finalizing", "processing", "finalizing");
          logDictationTiming(
            next,
            "finalization",
            "complete",
            monotonicNow(),
            undefined,
            { textLength: text.length, reason: "recognition-end" },
          );
          await completeText(text, next);
        } catch (err) {
          console.error(
            "[voice-dictation] complete_voice_dictation failed:",
            err,
          );
          if (lifecycle.isActive(runId)) {
            failRun(runId, "provider", {
              recoverable: !!text,
              transcript: text || undefined,
            });
          }
        } finally {
          if (lingeringSession === next) lingeringSession = null;
          if (session === next) session = null;
        }
        emit("voice:partial-transcript", { text: "", runId }).catch(() => {});
      };
      session = next;
      startSyntheticMeter(next);
      try {
        recognition.start();
        releaseStart(runId);
        if (!enterRecordingState(runId)) {
          recognition.abort();
          cleanup(next);
          return;
        }
        console.log("[voice-dictation] recognition.start() returned");
      } catch (err) {
        console.error("[voice-dictation] recognition.start threw:", err);
        stopMeter(next);
        stopTracks(next);
        if (session === next) session = null;
        throw err;
      }
      if (stopRequestedBeforeReady) {
        stop();
      }
    } catch (err) {
      console.error("[voice-dictation] startBrowser failed", err);
      releaseStart(runId);
      if (session?.runId === runId) session = null;
      if (!lifecycle.isActive(runId)) return;
      setHandsFreeActive(false);
      if (lifecycle.isActive(runId)) failRun(runId, speechFailure(String(err)));
    }
  };

  type BrowserRecognitionAbortResult =
    | { status: "aborted" }
    | { status: "stopped"; abortError: unknown }
    | { status: "failed"; abortError: unknown; stopError: unknown };

  const detachAndAbortBrowserRecognition = (
    target: VoiceSession,
  ): BrowserRecognitionAbortResult => {
    const recognition = target.recognition;
    if (!recognition) return { status: "aborted" };
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.abort();
      target.recognition = null;
      return { status: "aborted" };
    } catch (abortError) {
      try {
        recognition.stop();
        target.recognition = null;
        return { status: "stopped", abortError };
      } catch (stopError) {
        target.recognition = null;
        return { status: "failed", abortError, stopError };
      }
    }
  };

  const reportBrowserRecognitionAbort = (
    result: BrowserRecognitionAbortResult,
  ) => {
    if (result.status === "stopped") {
      console.warn(
        "[voice-dictation] browser recognition abort failed; stop fallback succeeded:",
        result.abortError,
      );
    } else if (result.status === "failed") {
      console.error(
        "[voice-dictation] browser recognition abort and stop failed:",
        { abortError: result.abortError, stopError: result.stopError },
      );
    }
  };

  const failBrowserRecognitionCleanup = (target: VoiceSession) => {
    const transcript = target.browserTranscript.trim();
    failRun(target.runId, "provider", {
      recoverable: !!transcript,
      transcript: transcript || undefined,
    });
    cleanup(target);
  };

  const cancel = (): boolean => {
    const current = session ?? lingeringSession;
    if (!current) {
      const runId = lifecycle.snapshot()?.runId;
      if (startInFlight && runId && lifecycle.isActive(runId)) {
        setHandsFreeActive(false);
        pendingHandsFreeTapAt = null;
        stopRequestedBeforeReady = true;
        abortPendingStart(runId);
        return true;
      }
      if (recoveryContext) return false;
      setHandsFreeActive(false);
      pendingHandsFreeTapAt = null;
      stopRequestedBeforeReady = true;
      invoke("hide_flow_bar").catch(() => {});
      return true;
    }
    if (
      current.finalizationStage === "pasting" ||
      current.finalizationStage === "saving-history"
    ) {
      return false;
    }
    setHandsFreeActive(false);
    pendingHandsFreeTapAt = null;
    current.cancelled = true;
    if (current.kind === "browser") {
      current.browserFinalizationStarted = true;
      const recognitionCleanup = detachAndAbortBrowserRecognition(current);
      reportBrowserRecognitionAbort(recognitionCleanup);
      if (recognitionCleanup.status === "failed") {
        failBrowserRecognitionCleanup(current);
        emit("voice:partial-transcript", {
          text: "",
          runId: current.runId,
        }).catch(() => {});
        return false;
      }
    }
    if (current.nativeFinalizeTimer !== undefined) {
      window.clearTimeout(current.nativeFinalizeTimer);
      current.nativeFinalizeTimer = undefined;
    }
    current.transcribeAbort?.abort();
    if (clearReleaseTail(current)) {
      discardEngineRecording(current, "cancel");
    } else if (!current.stopping) {
      current.stopping = true;
      if (current.kind === "server") {
        try {
          current.recorder?.stop();
        } catch {
          // recorder.stop can throw if not in 'recording' state — fall
          // through to the cleanup below regardless.
        }
      } else {
        discardEngineRecording(current, "cancel");
      }
    } else if (current.kind === "parakeet" || current.kind === "whisper") {
      // A released Parakeet run is still transcribing on the model, and a
      // released Whisper run may still be waiting for its model; without this
      // they would keep at it for a run that has ended.
      discardEngineRecording(current, "cancel");
    }
    cleanup(current);
    emit("voice:partial-transcript", { text: "", runId: current.runId }).catch(
      () => {},
    );
    return true;
  };

  // Parakeet transcribes while the key is held, so the stop call itself
  // returns the finished text; there is no final-transcript event to wait for.
  const finishParakeet = async (target: VoiceSession) => {
    target.nativeFinalizationStarted = true;
    try {
      let result: OnDeviceStopResult | null;
      try {
        result = await invoke<OnDeviceStopResult | null>(
          "audio_transcription_stop",
          { owner: "dictation", runId: target.runId },
        );
      } catch (err) {
        if (!target.cancelled) {
          console.warn("[voice-dictation] Parakeet stop failed:", err);
        }
        if (lifecycle.isActive(target.runId)) {
          failRun(target.runId, speechFailure(String(err)));
        }
        cleanup(target);
        return;
      }
      if (result?.voice === "silent" && !result.dictation) {
        logDictationTiming(
          target,
          "finalization",
          "complete",
          monotonicNow(),
          undefined,
          { reason: "silent", textLength: 0 },
        );
        if (!isRunActive(target)) {
          cleanup(target);
          return;
        }
        await completeText("", target);
        return;
      }
      const transcript = result?.dictation;
      if (!transcript) {
        console.error(
          "[voice-dictation] Parakeet stop returned no transcript for a dictation",
        );
        if (lifecycle.isActive(target.runId)) failRun(target.runId, "provider");
        cleanup(target);
        return;
      }
      const text = transcript.text.trim();
      logDictationTiming(
        target,
        "finalization",
        "complete",
        monotonicNow(),
        undefined,
        {
          pass: transcript.pass,
          releaseToTextMs: transcript.releaseToTextMs,
          audioMs: transcript.audioMs,
          textLength: text.length,
        },
      );
      if (!isRunActive(target)) {
        cleanup(target);
        return;
      }
      await completeText(text, target).catch((err) => {
        console.error("[voice-dictation] Parakeet finalization failed:", err);
        if (lifecycle.isActive(target.runId)) {
          failRun(
            target.runId,
            "provider",
            text
              ? { recoverable: true, transcript: text }
              : { recoverable: false },
          );
        }
      });
    } finally {
      if (lingeringSession === target) lingeringSession = null;
      if (session === target) session = null;
      emit("voice:partial-transcript", {
        text: "",
        runId: target.runId,
      }).catch(() => {});
    }
  };

  // Tells Apple Speech or Whisper to stop and finalizes once the last text
  // arrives. Whisper's stop answers after its last pass, so that answer ends
  // the run; a failed or missing answer is a provider failure, never no
  // speech. Apple Speech finalizes on its final; a silent verdict with
  // nothing transcribed ends once that final is in or NATIVE_FINAL_GRACE_MS
  // has passed.
  const stopAndFinalize = (lingering: VoiceSession) => {
    const stopCmd =
      lingering.kind === "whisper"
        ? "audio_transcription_stop"
        : "native_speech_stop";
    const stopRequest = invoke<NativeStopResult | OnDeviceStopResult | null>(
      stopCmd,
      {
        owner: "dictation",
        runId: lingering.runId,
      },
    );
    const stopAtMs = Date.now();
    const clearFinalizeTimer = () => {
      if (lingering.nativeFinalizeTimer !== undefined) {
        window.clearTimeout(lingering.nativeFinalizeTimer);
        lingering.nativeFinalizeTimer = undefined;
      }
    };
    const endFinalization = () => {
      if (lingeringSession === lingering) lingeringSession = null;
      if (session === lingering) session = null;
      emit("voice:partial-transcript", {
        text: "",
        runId: lingering.runId,
      }).catch(() => {});
    };
    // Claims the run's last text, or `null` when it has already finished.
    const takeText = (reason: string): string | null => {
      if (lingering.nativeFinalizationStarted) return null;
      clearFinalizeTimer();
      window.clearTimeout(finalizeTimeout);
      lingering.nativeFinalizationStarted = true;
      if (!isRunActive(lingering)) {
        cleanup(lingering);
        return null;
      }
      const text = lingering.browserTranscript.trim();
      lingering.browserTranscript = "";
      logDictationTiming(
        lingering,
        "finalization",
        "complete",
        monotonicNow(),
        undefined,
        { reason, textLength: text.length },
      );
      return text;
    };
    const failProvider = (text: string) => {
      if (lifecycle.isActive(lingering.runId)) {
        failRun(
          lingering.runId,
          "provider",
          text
            ? { recoverable: true, transcript: text }
            : { recoverable: false },
        );
      }
    };
    const finalize = (reason: "final" | "stopped" | "timeout" | "silent") => {
      const text = takeText(reason);
      if (text === null) return;
      void completeText(text, lingering)
        .catch((err) => {
          console.error("[voice-dictation] finalization failed:", err);
          failProvider(text);
        })
        .finally(endFinalization);
    };
    const failWhisper = (reason: "failure" | "timeout") => {
      const text = takeText(reason);
      if (text === null) return;
      failProvider(text);
      cleanup(lingering);
      endFinalization();
    };
    const heldSeconds = (stopAtMs - lingering.startedAt) / 1000;
    const finalizeTimeoutMs =
      lingering.kind === "whisper"
        ? WHISPER_STOP_TIMEOUT_BASE_MS + 1000 * heldSeconds
        : Math.min(8000, Math.max(3000, 3000 + 100 * heldSeconds));
    const finalizeTimeout = window.setTimeout(() => {
      if (lingering.kind === "whisper") {
        console.warn(
          `[voice-dictation] Whisper did not finish within ${finalizeTimeoutMs} ms of the stop`,
        );
        failWhisper("timeout");
      } else {
        finalize("timeout");
      }
    }, finalizeTimeoutMs);
    if (lingering.kind === "whisper") {
      void stopRequest.then(
        (answer) => {
          const result = answer as OnDeviceStopResult | null;
          if (lingering.nativeFinalizationStarted) return;
          if (result?.failure) {
            console.warn(
              "[voice-dictation] Whisper dictation stop failed:",
              result.failure,
            );
            failWhisper("failure");
            return;
          }
          window.clearTimeout(finalizeTimeout);
          if (result?.words === "discard") {
            lingering.browserTranscript = "";
            finalize("silent");
            return;
          }
          if (!result?.words) {
            console.warn(
              "[voice-dictation] Whisper stop found no dictation to judge; finishing with the text already received",
            );
          }
          lingering.nativeFinalizeTimer = window.setTimeout(
            () => finalize("stopped"),
            WHISPER_STOP_SETTLE_MS,
          );
        },
        (err) => {
          console.warn(`[voice-dictation] ${stopCmd} failed:`, err);
          failWhisper("failure");
        },
      );
      return;
    }
    let finalArrived = false;
    let silentVerdict = false;
    lingering.onNativeFinalize = () => {
      if (lingering.nativeFinalizationStarted) return;
      finalArrived = true;
      clearFinalizeTimer();
      if (silentVerdict && !lingering.browserTranscript.trim()) {
        finalize("silent");
        return;
      }
      lingering.nativeFinalizeTimer = window.setTimeout(
        () => finalize("final"),
        250,
      );
    };
    void stopRequest.then(
      (result) => {
        if (result?.voice !== "silent" || lingering.browserTranscript.trim()) {
          return;
        }
        if (finalArrived) {
          finalize("silent");
          return;
        }
        silentVerdict = true;
        lingering.nativeFinalizeTimer = window.setTimeout(
          () => finalize("silent"),
          NATIVE_FINAL_GRACE_MS,
        );
      },
      (err) => {
        console.warn(`[voice-dictation] ${stopCmd} failed:`, err);
        if (lifecycle.isActive(lingering.runId)) {
          failRun(lingering.runId, "provider");
          cleanup(lingering);
        }
      },
    );
  };

  // The engine keeps recording for RELEASE_TAIL_MS after the key comes up,
  // because people release on the last syllable.
  const endReleaseTail = (target: VoiceSession) => {
    target.releaseTailTimer = undefined;
    if (target.nativeFinalizationStarted) return;
    if (!isRunActive(target) || lingeringSession !== target) {
      discardEngineRecording(target, "release tail");
      cleanup(target);
      return;
    }
    stopTracks(target);
    if (target.kind === "parakeet") {
      void finishParakeet(target);
    } else {
      stopAndFinalize(target);
    }
  };

  // `pushLink`: a push-to-talk link's up, push-to-talk in any key mode.
  const stop = (heldMs?: number, pushLink = false) => {
    const shortTap =
      (mode === "push-to-talk" || pushLink) &&
      !handsFreeActive &&
      heldMs !== undefined &&
      heldMs < SHORT_TAP_MS;
    const current = session;
    if (!current) {
      if (startInFlight) {
        stopRequestedBeforeReady = true;
        if (shortTap) pendingHandsFreeTapAt = Date.now();
        const runId = lifecycle.snapshot()?.runId;
        if (runId && lifecycle.isActive(runId)) {
          abortPendingStart(runId, shortTap);
        }
      }
      if (shortTap) console.log(`[voice-dictation] short tap (${heldMs} ms)`);
      return;
    }
    if (current.stopping) return;
    current.stopping = true;
    if (current.starting || shortTap) {
      if (mode === "push-to-talk" && !handsFreeActive) {
        pendingHandsFreeTapAt = Date.now();
      }
      if (handsFreeActive) {
        setHandsFreeActive(false);
      }
      current.cancelled = true;
      if (current.kind === "browser") {
        current.browserFinalizationStarted = true;
        const recognitionCleanup = detachAndAbortBrowserRecognition(current);
        reportBrowserRecognitionAbort(recognitionCleanup);
        if (recognitionCleanup.status === "failed") {
          failBrowserRecognitionCleanup(current);
          return;
        }
      } else {
        discardEngineRecording(current, shortTap ? "short tap" : "early stop");
      }
      if (shortTap) {
        console.log(`[voice-dictation] short tap (${heldMs} ms)`);
        endShortTap(current.runId);
      }
      cleanup(current);
      return;
    }
    setHandsFreeActive(false);
    revealRun(current.runId);
    current.releasedAtMs = monotonicNow();
    logDictationTiming(current, "release", "complete", current.releasedAtMs);
    try {
      if (current.kind === "server") {
        if (
          !transitionRun(
            current.runId,
            "finalizing",
            "processing",
            "finalizing",
          )
        ) {
          cleanup(current);
          return;
        }
        current.recorder?.stop();
      } else if (
        current.kind === "native" ||
        current.kind === "whisper" ||
        current.kind === "parakeet"
      ) {
        transitionRun(current.runId, "finalizing", "processing", "finalizing");
        stopMeter(current);
        const target = current;
        // Released now, though still recording: a press during the tail
        // meets a run that is finalizing, not one it has to wait out.
        if (session === target) session = null;
        lingeringSession = target;
        releaseStart(target.runId);
        target.releaseTailTimer = window.setTimeout(
          () => endReleaseTail(target),
          RELEASE_TAIL_MS,
        );
      } else {
        const initialText = current.browserTranscript.trim();
        const sinceLastResult =
          current.lastResultAt > 0
            ? Date.now() - current.lastResultAt
            : Infinity;
        const QUIET_MS = 600;
        const userFellSilent = sinceLastResult > QUIET_MS;

        const lingering = current;
        if (session === current) session = null;
        lingeringSession = lingering;
        releaseStart(current.runId);
        transitionRun(current.runId, "finalizing", "processing", "finalizing");
        stopMeter(lingering);
        if (lingering.stream) {
          lingering.stream.getTracks().forEach((track) => {
            try {
              track.stop();
            } catch (error) {
              console.warn("[voice-dictation] audio track stop failed:", error);
            }
          });
          lingering.stream = null;
        }
        const finishBrowser = (reason: "quiet-release" | "tail-capture") => {
          if (lingering.browserFinalizationStarted) return;
          lingering.browserFinalizationStarted = true;
          if (!isRunActive(lingering)) {
            cleanup(lingering);
            return;
          }
          const recognitionCleanup =
            detachAndAbortBrowserRecognition(lingering);
          reportBrowserRecognitionAbort(recognitionCleanup);
          if (recognitionCleanup.status === "failed") {
            failBrowserRecognitionCleanup(lingering);
            return;
          }
          stopTracks(lingering);
          const finalText = lingering.browserTranscript.trim();
          lingering.browserTranscript = "";
          logDictationTiming(
            lingering,
            "finalization",
            "complete",
            monotonicNow(),
            undefined,
            { textLength: finalText.length, reason },
          );
          void completeText(finalText, lingering)
            .catch((err) => {
              console.error(
                "[voice-dictation] browser finalization failed:",
                err,
              );
              if (lifecycle.isActive(lingering.runId)) {
                failRun(lingering.runId, "provider", {
                  recoverable: !!finalText,
                  transcript: finalText || undefined,
                });
              }
            })
            .finally(() => {
              if (lingeringSession === lingering) lingeringSession = null;
              if (session === lingering) session = null;
              emit("voice:partial-transcript", {
                text: "",
                runId: lingering.runId,
              }).catch(() => {});
            });
        };
        if (!initialText || userFellSilent) {
          finishBrowser("quiet-release");
        } else {
          window.setTimeout(() => finishBrowser("tail-capture"), 1_500);
        }
      }
    } catch (err) {
      console.error("[voice-dictation] stop failed", err);
      failRun(current.runId, "provider", {
        recoverable: !!current.browserTranscript.trim(),
        transcript: current.browserTranscript.trim() || undefined,
      });
      cleanup(current);
    }
  };

  configureVocabularyClient(serverUrl);
  void loadVocabulary();
  if (enabled && isMacPlatform()) {
    invoke("speech_detector_prepare").catch((err) => {
      console.warn("[voice-dictation] speech_detector_prepare failed:", err);
    });
  }

  interface FocusEventPayload {
    windowLabel?: string;
  }
  const isMainWindow = (label?: string) =>
    label === "main" || label === "popover";
  registerListener(
    listen<FocusEventPayload>("tauri://blur", (ev) => {
      if (!isMainWindow(ev.payload?.windowLabel)) return;
      invoke("recording_pill_set_detached", { detached: true }).catch(() => {});
    }),
  );
  registerListener(
    listen<FocusEventPayload>("tauri://focus", (ev) => {
      if (!isMainWindow(ev.payload?.windowLabel)) return;
      invoke("recording_pill_set_detached", { detached: false }).catch(
        () => {},
      );
    }),
  );

  registerListener(
    listen("voice:flow-bar-ready", () => {
      emit("voice:state-change", latestFlowStatePayload).catch(() => {});
    }),
  );
  registerListener(
    onAudioLevel(({ source, synthetic, runId }) => {
      if (source !== "mic" || synthetic) return;
      const current = session;
      if (
        current?.kind === "native" ||
        current?.kind === "whisper" ||
        current?.kind === "parakeet"
      ) {
        if (!isCurrentDictationRun(lifecycle, current.runId, runId)) return;
        current.meterHasRealSignal = true;
      }
    }),
  );
  registerListener(
    onPartialTranscript(({ text, runId, source }) => {
      if (source !== "mic") return;
      const current = session;
      if (
        !current ||
        (current.kind !== "native" &&
          current.kind !== "whisper" &&
          current.kind !== "parakeet")
      )
        return;
      if (
        current.cancelled ||
        current.stopping ||
        !isCurrentDictationRun(lifecycle, current.runId, runId)
      ) {
        return;
      }
      setInterimTranscript(current, text);
    }),
  );
  registerListener(
    onFinalTranscript(({ text, runId, source }) => {
      if (source !== "mic") return;
      const current = [session, lingeringSession].find(
        (candidate) => candidate?.runId === runId,
      );
      if (
        !current ||
        (current.kind !== "native" && current.kind !== "whisper") ||
        current.cancelled ||
        current.nativeFinalizationStarted ||
        !isCurrentDictationRun(lifecycle, current.runId, runId)
      ) {
        return;
      }
      appendFinalTranscript(current, text);
      if (current === lingeringSession) {
        current.onNativeFinalize?.();
      }
    }),
  );
  registerListener(
    onSpeechError(({ error, runId, source }) => {
      if (
        source !== "mic" ||
        typeof runId !== "number" ||
        !Number.isSafeInteger(runId)
      ) {
        return;
      }
      const current = [session, lingeringSession].find(
        (candidate) => candidate?.runId === runId,
      );
      console.error("[voice-dictation] native speech error:", error);
      if (!current && runId === startInFlightRunId) {
        startSpeechError = { runId, error };
        return;
      }
      if (
        !current ||
        (current.kind !== "native" && current.kind !== "whisper") ||
        current.cancelled ||
        current.nativeFinalizationStarted ||
        !isCurrentDictationRun(lifecycle, current.runId, runId)
      ) {
        return;
      }
      const text = current.browserTranscript.trim();
      if (!text) {
        failSpeechErrorWithoutText(current, runId, error);
        return;
      }
      if (current.nativeFinalizeTimer !== undefined) {
        window.clearTimeout(current.nativeFinalizeTimer);
        current.nativeFinalizeTimer = undefined;
      }
      current.nativeFinalizationStarted = true;
      if (session === current) session = null;
      lingeringSession = current;
      transitionRun(runId, "finalizing", "processing", "finalizing");
      if (current.kind === "native") {
        invoke("native_speech_cancel", { owner: "dictation", runId }).catch(
          () => {},
        );
      } else {
        invoke("audio_transcription_stop", { owner: "dictation", runId }).catch(
          () => {},
        );
      }
      stopMeter(current);
      stopTracks(current);
      current.browserTranscript = "";
      void completeText(text, current)
        .catch((err) => {
          console.error(
            "[voice-dictation] speech error finalization failed:",
            err,
          );
          if (lifecycle.isActive(runId)) {
            failRun(runId, "provider", {
              recoverable: true,
              transcript: text,
            });
          }
        })
        .finally(() => {
          if (lingeringSession === current) lingeringSession = null;
          if (session === current) session = null;
        });
    }),
  );

  registerListener(
    listen<{ runId?: number }>("voice:retry-history", (event) => {
      const requestedRunId = event.payload?.runId;
      if (
        typeof requestedRunId !== "number" ||
        !Number.isSafeInteger(requestedRunId)
      ) {
        return;
      }
      const target = recoveryContext;
      if (
        !target ||
        target.runId !== requestedRunId ||
        !lifecycle.isLatest(target.runId) ||
        target.historySaved ||
        !target.historyFullText ||
        !lifecycle.retryHistory(target.runId)
      ) {
        return;
      }
      setFlowState("processing", "saving-history", { runId: target.runId });
      void saveDictationHistory(
        target,
        target.historyFullText,
        target.historyCleanedText ?? null,
      )
        .then(() => {
          if (!lifecycle.isLatest(target.runId)) return;
          if (
            target.terminalFailure === "history-save" &&
            target.insertionOutcome
          ) {
            const state =
              target.insertionOutcome === "copied" ? "copied" : "complete";
            const phase =
              target.insertionOutcome === "copied" ? "copied" : "completed";
            if (!lifecycle.finish(target.runId, phase)) return;
            recoveryContext = null;
            setFlowState(state, undefined, {
              runId: target.runId,
              insertion: target.insertionOutcome,
              historySaved: true,
            });
            dismissRunAfter(
              target.runId,
              target.insertionOutcome === "inserted" ? 1_200 : 1_800,
            );
            return;
          }
          if (!lifecycle.finish(target.runId, "failed")) return;
          recoveryContext = null;
          setFlowState("error", undefined, {
            runId: target.runId,
            failure: "paste",
            insertion: null,
            recoverable: true,
            historySaved: true,
            transcript: target.historyCleanedText || target.historyFullText,
            ...(target.historyCleanedText &&
            target.historyCleanedText !== target.historyFullText
              ? { originalTranscript: target.historyFullText }
              : {}),
          });
        })
        .catch(() => {
          if (
            !lifecycle.isLatest(target.runId) ||
            !lifecycle.finish(target.runId, "failed")
          ) {
            return;
          }
          setFlowState("error", undefined, {
            runId: target.runId,
            failure: target.terminalFailure ?? "history-save",
            insertion: target.insertionOutcome ?? null,
            recoverable: !!target.historyFullText,
            retryHistory: true,
            historySaved: false,
            transcript: target.historyCleanedText || target.historyFullText,
            ...(target.historyCleanedText &&
            target.historyCleanedText !== target.historyFullText
              ? { originalTranscript: target.historyFullText }
              : {}),
          });
        });
    }),
  );

  registerListener(
    listen<{ runId?: number }>("voice:dismiss-recovery", (event) => {
      const runId = event.payload?.runId;
      if (
        typeof runId !== "number" ||
        !Number.isSafeInteger(runId) ||
        recoveryContext?.runId !== runId
      ) {
        return;
      }
      recoveryContext = null;
      if (lifecycle.isLatest(runId)) {
        setFlowState("idle", undefined, { runId });
      }
    }),
  );

  // clips://dictate?mode=hands-free: starts a dictation that runs until the
  // next press (this link, the dictation key or Escape); pressed while one
  // runs, it stops it.
  // Stops the running (or starting) dictation. A start that hasn't made a
  // session yet may never settle, so its completion can't be left to disarm
  // hands-free (and Escape).
  const stopIncludingPendingStart = () => {
    const stillStarting = !session;
    stop();
    if (stillStarting && handsFreeActive) setHandsFreeActive(false);
  };

  const startOrStopHandsFreeFromLink = () => {
    if (session || startInFlight) {
      stopIncludingPendingStart();
      return;
    }
    setHandsFreeActive(true);
    void start("link-hands-free").then(() => {
      if (handsFreeActive && !session && !startInFlight) {
        setHandsFreeActive(false);
      }
    });
  };

  const shortcutStartListener = listen<VoiceShortcutEvent>(
    "voice:shortcut-start",
    (event) => {
      const source = event.payload.source;
      if (!acceptsShortcut(source)) return;
      const action = dictationInput(
        source === "link"
          ? { kind: "start", source, stopOnly: event.payload.stopOnly === true }
          : source === "link-hands-free"
            ? { kind: "start", source }
            : { kind: "start", source: "key" },
      );
      switch (action) {
        case "hands-free-link":
          startOrStopHandsFreeFromLink();
          return;
        case "stop-running":
          if (session || startInFlight) stopIncludingPendingStart();
          return;
        case "start-link":
          // Push-to-talk link down, whatever the key's mode setting is.
          void start("link");
          return;
        case "ignore":
        case "stop-link":
          return;
        case "key":
          break;
      }
      if (mode === "toggle" && (session || startInFlight)) {
        stopIncludingPendingStart();
        return;
      }
      if (mode === "push-to-talk" && handsFreeActive) {
        // Like the links: a hands-free start still hanging is disarmed too.
        stopIncludingPendingStart();
        return;
      }
      const upgradeToHandsFree =
        mode === "push-to-talk" &&
        pendingHandsFreeTapAt !== null &&
        Date.now() - pendingHandsFreeTapAt < HANDS_FREE_UPGRADE_WINDOW_MS;
      pendingHandsFreeTapAt = null;
      if (upgradeToHandsFree) {
        setHandsFreeActive(true);
      }
      void start(event.payload?.source).then(() => {
        // Race guard: the physical key-up of this same upgrade press (a
        // hands-free tap is typically brief) independently calls
        // Rust's `set_dictation_active_and_sync_escape(false)` and can land
        // after our arm-on-upgrade invoke above, disarming Escape for a
        // session that's actually still live. Re-assert once start() has
        // settled (by then the key-edge noise from this press is over) so
        // the two writers can't leave Escape stuck disarmed. No-op unless
        // still hands-free (start failed / was superseded clears the flag
        // via setHandsFreeActive(false) already).
        if (upgradeToHandsFree && handsFreeActive) {
          invoke("set_dictation_escape_active", { active: true }).catch(
            () => {},
          );
        }
      });
    },
  );
  registerListener(shortcutStartListener);
  // Native routes clips://dictate presses here only while this listener is
  // up: it knows it by this id, and waits (or ignores push links) between
  // this install's teardown and the next install.
  const dictationListenerId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  // A hands-free link that launched the app was held natively until this
  // listener existed; ask for it now.
  void shortcutStartListener
    .then(() =>
      // A disabled install couldn't start it: leave it (and link presses)
      // waiting natively for an enabled one.
      disposed || !enabled
        ? false
        : invoke<boolean>("take_pending_dictate_link", {
            listener: dictationListenerId,
          }),
    )
    .then((pending) => {
      if (
        pending &&
        !disposed &&
        dictationInput({ kind: "start", source: "link-hands-free" }) ===
          "hands-free-link"
      ) {
        startOrStopHandsFreeFromLink();
      }
    })
    .catch(() => {});
  registerListener(
    listen<VoiceShortcutEvent>("voice:shortcut-stop", (event) => {
      if (!acceptsShortcut(event.payload?.source)) return;
      if (event.payload.source === "link") {
        // Only the up of the link press that started this dictation ends
        // it, even in toggle mode.
        if (dictationInput({ kind: "stop", source: "link" }) === "stop-link") {
          // The hold time, so a brief accidental press is a discarded tap.
          stop(event.payload.heldMs, true);
          // A link has no double-tap gesture: an early link up must not
          // read as the first tap of the key's hands-free upgrade.
          pendingHandsFreeTapAt = null;
        }
        return;
      }
      dictationInput({ kind: "stop", source: "key" });
      if (handsFreeActive) return;
      if (mode === "toggle") return;
      stop(event.payload.heldMs);
    }),
  );
  registerListener(
    listen("voice:accept", () => {
      if (session && !session.stopping) stop();
    }),
  );
  registerListener(
    listen("voice:cancel", () => {
      if (!cancel()) return;
      const sessionAtCancel = session;
      const lingeringAtCancel = lingeringSession;
      window.setTimeout(() => {
        if (disposed) return;
        if (
          session !== sessionAtCancel ||
          lingeringSession !== lingeringAtCancel
        ) {
          return;
        }
        invoke("hide_flow_bar").catch(() => {});
      }, 250);
    }),
  );

  console.log(
    `[voice-dictation] installed v3 (no-warm-stream): engine=${engine} polish=${polish}`,
  );

  const forceStopSession = (target: VoiceSession | null) => {
    if (!target) return;
    const inReleaseTail = clearReleaseTail(target);
    if (target.stopping && !inReleaseTail) return;
    target.stopping = true;
    target.cancelled = true;
    target.transcribeAbort?.abort();
    if (target.kind === "server") {
      try {
        target.recorder?.stop();
      } catch {
        // recorder.stop can throw if not in 'recording' state.
      }
    } else if (
      target.kind === "native" ||
      target.kind === "whisper" ||
      target.kind === "parakeet"
    ) {
      discardEngineRecording(target, "dispose");
    } else {
      try {
        target.recognition?.abort();
      } catch {
        // ignore
      }
    }
  };

  return () => {
    disposed = true;
    invoke("dictation_listener_gone", { listener: dictationListenerId }).catch(
      () => {},
    );
    enabled = false;
    serverUrl = "";
    shortcut = "both";
    mode = "push-to-talk";
    setHandsFreeActive(false);
    pendingHandsFreeTapAt = null;
    unlistens.forEach((u) => {
      try {
        u();
      } catch {
        // ignore
      }
    });
    unlistens.length = 0;
    forceStopSession(session);
    if (lingeringSession && lingeringSession !== session) {
      forceStopSession(lingeringSession);
    }
    cleanup(session);
    invoke("hide_flow_bar").catch(() => {});
  };
}
