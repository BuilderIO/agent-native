import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listen: vi.fn(),
  emit: vi.fn(),
  transcribe: vi.fn(),
  prepareLocalExport: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("@tauri-apps/api/event", () => ({
  listen: mocks.listen,
  emit: mocks.emit,
}));
vi.mock("./audio-cue", () => ({
  createAudioCue: () => ({
    playBeforeCapture: async () => {},
    cleanup: () => {},
  }),
}));
vi.mock("./transcription-capture", () => ({
  startTranscriptionCapture: mocks.transcribe,
  shouldStartLocalRecordingTranscription: (enabled: boolean) => enabled,
}));
vi.mock("./local-export", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./local-export")>();
  return {
    ...actual,
    prepareLocalRecordingExport: mocks.prepareLocalExport,
  };
});

import { requestRecordingContext } from "../lookback/context-api";
import { PREPARING_AFTER_COUNTDOWN_DELAY_MS } from "./preparing-after-countdown";
import {
  emitRecorderSession,
  forgetRewindClipOriginIfNoRequest,
  getRewindClipOrigin,
  rememberRewindClipOrigin,
  startRecording,
  type StartParams,
} from "./recorder";
import { RECORDER_DISCARD_EVENT } from "./recorder-events";
import type { TranscriptionCapture } from "./transcription-capture";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function capture(): TranscriptionCapture {
  return {
    stop: vi.fn(async () => ({ text: "", segments: [] })),
    cancel: vi.fn(async () => {}),
    pause: vi.fn(async () => {}),
    resume: vi.fn(async () => {}),
    resetTimeline: vi.fn(async () => {}),
  };
}

class TestMediaStream {
  private tracks: MediaStreamTrack[];

  constructor(tracks: MediaStreamTrack[] = []) {
    this.tracks = [...tracks];
  }

  getTracks() {
    return [...this.tracks];
  }

  getVideoTracks() {
    return this.tracks.filter((track) => track.kind === "video");
  }

  getAudioTracks() {
    return this.tracks.filter((track) => track.kind === "audio");
  }

  addTrack(track: MediaStreamTrack) {
    this.tracks.push(track);
  }

  removeTrack(track: MediaStreamTrack) {
    this.tracks = this.tracks.filter((candidate) => candidate !== track);
  }
}

class TestMediaRecorder {
  static isTypeSupported = vi.fn(() => true);

  state: RecordingState = "inactive";
  ondataavailable: ((event: BlobEvent) => void) | null = null;
  private eventListeners = new Map<string, Set<(event: Event) => void>>();
  start = vi.fn(() => {
    mediaRecorderStart();
    this.state = "recording";
  });
  stop = vi.fn(() => {
    if (rejectMediaRecorderStop) {
      throw new Error("Unable to finalize the late recording");
    }
    if (emitStopChunk) {
      this.ondataavailable?.({
        data: new Blob(["clip"], { type: "video/webm" }),
      } as BlobEvent);
    }
    this.state = "inactive";
    for (const listener of this.eventListeners.get("stop") ?? []) {
      listener(new Event("stop"));
    }
  });
  pause = vi.fn(() => {
    this.state = "paused";
  });
  resume = vi.fn(() => {
    this.state = "recording";
  });
  requestData = vi.fn();
  addEventListener = vi.fn((type: string, listener: (event: Event) => void) => {
    const listeners = this.eventListeners.get(type) ?? new Set();
    listeners.add(listener);
    this.eventListeners.set(type, listeners);
  });
}

const mediaRecorderStart = vi.fn();
let emitStopChunk = false;
let rejectMediaRecorderStop = false;

function installRecordingBackupStore() {
  const stores = new Set<string>();
  const database = {
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore(name: string) {
      stores.add(name);
      return { createIndex: vi.fn() };
    },
    transaction() {
      const tx: {
        error: null;
        oncomplete: (() => void) | null;
        onabort: (() => void) | null;
        onerror: (() => void) | null;
        objectStore: () => {
          put: ReturnType<typeof vi.fn>;
          delete: ReturnType<typeof vi.fn>;
          index: () => {
            openCursor: () => {
              result: null;
              onsuccess: (() => void) | null;
            };
          };
        };
      } = {
        error: null,
        oncomplete: null,
        onabort: null,
        onerror: null,
        objectStore: () => ({
          put: vi.fn(),
          delete: vi.fn(),
          index: () => ({
            openCursor: () => {
              const request = {
                result: null,
                onsuccess: null as (() => void) | null,
              };
              queueMicrotask(() => request.onsuccess?.());
              return request;
            },
          }),
        }),
      };
      queueMicrotask(() => tx.oncomplete?.());
      return tx;
    },
    close: vi.fn(),
  };
  const indexedDB = {
    open: vi.fn(() => {
      const request = {
        result: database,
        onupgradeneeded: null as (() => void) | null,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
        error: null,
      };
      queueMicrotask(() => {
        request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    }),
  };
  vi.stubGlobal("indexedDB", indexedDB as unknown as IDBFactory);
  vi.stubGlobal("IDBKeyRange", { only: (key: string) => key });
}

function createLocalExport() {
  return {
    folderPath: "/recordings/test",
    start: vi.fn(),
    stop: vi.fn(async () => []),
    cancel: vi.fn(async () => {}),
    pause: vi.fn(),
    resume: vi.fn(),
  };
}

const localExports: ReturnType<typeof createLocalExport>[] = [];

const params: StartParams = {
  serverUrl: "http://localhost:8080",
  mode: "screen",
  source: "window",
  micOn: true,
  cameraOn: false,
  micId: "webkit-selected-id",
  micLabel: "USB Microphone",
};

const handlers = new Map<string, Set<(event: { payload: unknown }) => void>>();
const nativeCommands = new Map<string, (args?: unknown) => Promise<unknown>>();

function nativeStartInfo(args: unknown) {
  return {
    recordingId: (args as { recordingId?: string } | undefined)?.recordingId,
    width: 1920,
    height: 1080,
    frameRate: 24,
    startedAtMs: Date.now(),
    startUncertaintyMs: 1,
  };
}
let getUserMedia: ReturnType<typeof vi.fn>;
let fetchMock: ReturnType<typeof vi.fn>;
let trashRecordingStatus = 200;
let createStorageMode: string | undefined;
const localStorageValues = new Map<string, string>();

function calls(command: string) {
  return mocks.invoke.mock.calls.filter(([name]) => name === command);
}

async function flush() {
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  localStorageValues.clear();
  emitStopChunk = false;
  rejectMediaRecorderStop = false;
  handlers.clear();
  nativeCommands.clear();
  getUserMedia = vi.fn(() => new Promise(() => {}));
  localExports.length = 0;
  mocks.prepareLocalExport.mockImplementation(async () => {
    const localExport = createLocalExport();
    localExports.push(localExport);
    return localExport;
  });
  vi.stubGlobal("navigator", {
    platform: "MacIntel",
    mediaDevices: { getUserMedia, enumerateDevices: vi.fn() },
  });
  const storage = {
    getItem: (key: string) => localStorageValues.get(key) ?? null,
    setItem: (key: string, value: string) => localStorageValues.set(key, value),
    removeItem: (key: string) => localStorageValues.delete(key),
  };
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    localStorage: storage,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  });
  mocks.listen.mockImplementation(async (name, callback) => {
    const callbacks = handlers.get(name) ?? new Set();
    callbacks.add(callback);
    handlers.set(name, callbacks);
    return () => callbacks.delete(callback);
  });
  mocks.emit.mockImplementation(async (name, payload) => {
    for (const handler of handlers.get(name) ?? []) handler({ payload });
  });
  mocks.invoke.mockImplementation(async (name, args) => {
    if (nativeCommands.has(name)) return nativeCommands.get(name)!(args);
    if (name === "rewind_capture_suspension_acquire") {
      return { leaseId: null, suspendedRewind: false };
    }
    if (name === "show_countdown") {
      const attemptId = (args as { attemptId?: string } | undefined)?.attemptId;
      setTimeout(() => {
        void mocks.emit("clips:countdown-presented", { attemptId });
      }, 0);
      setTimeout(() => {
        void mocks.emit("clips:countdown-done", { attemptId, cause: "timer" });
      }, 3_600);
      return 1;
    }
    if (name === "active_window_context") return { appName: "Example" };
    if (name === "native_fullscreen_recording_begin") {
      return nativeStartInfo(args);
    }
    return undefined;
  });
  let nextRecordingId = 0;
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const requestBody = (
      typeof init?.body === "string" ? JSON.parse(init.body) : {}
    ) as {
      id?: string;
    };
    const isFinalChunk =
      url.includes("/chunk?") &&
      new URL(url).searchParams.get("isFinal") === "1";
    return new Response(
      JSON.stringify(
        url.endsWith("/create-recording")
          ? {
              result: {
                id: requestBody.id ?? `recording-${++nextRecordingId}`,
                uploadMode: "streaming",
                storageMode: createStorageMode,
              },
            }
          : isFinalChunk
            ? {
                ok: true,
                finalized: true,
                status: "ready",
                sourceSizeBytes: 4,
                durationMs: 100,
              }
            : {},
      ),
      {
        status: url.endsWith("/trash-recording") ? trashRecordingStatus : 200,
      },
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  mocks.transcribe.mockResolvedValue(capture());
});

function createdRecordingId() {
  const request = fetchMock.mock.calls.find(([url]) =>
    String(url).endsWith("/create-recording"),
  );
  return JSON.parse(String(request?.[1]?.body ?? "{}")).id as string;
}

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  emitStopChunk = false;
  rejectMediaRecorderStop = false;
  trashRecordingStatus = 200;
  createStorageMode = undefined;
});

describe("recorder session event", () => {
  it("emits the requested context flag and recording URL", () => {
    emitRecorderSession(
      "https://clips.example/",
      "recording-1",
      false,
      true,
      true,
    );

    expect(mocks.emit).toHaveBeenCalledWith("clips:recorder-session", {
      viewUrl: "https://clips.example/r/recording-1",
      recordingId: "recording-1",
      localOnly: false,
      microphoneEnabled: true,
      lookbackEnabled: true,
    });
  });

  it("never enables context for a local-only recording", () => {
    emitRecorderSession(null, "recording-1", true, false, true);

    expect(mocks.emit).toHaveBeenCalledWith("clips:recorder-session", {
      viewUrl: null,
      recordingId: "recording-1",
      localOnly: true,
      microphoneEnabled: false,
      lookbackEnabled: false,
    });
  });
});

describe("native recording startup", () => {
  it("retains origins for more than fifty outstanding recordings", () => {
    const now = Date.now();
    for (let index = 0; index < 51; index++) {
      const startedAt = new Date(now - index * 1_000).toISOString();
      rememberRewindClipOrigin({
        recordingId: `recording-${index}`,
        startedAt,
        includeMicrophone: true,
        includeSystemAudio: false,
        rememberedAt: startedAt,
      });
    }

    expect(getRewindClipOrigin("recording-0")).not.toBeNull();
    expect(getRewindClipOrigin("recording-50")).not.toBeNull();
  });

  it("forgets an origin when no earlier screen-time request is needed", () => {
    const now = new Date().toISOString();
    rememberRewindClipOrigin({
      recordingId: "recording-no-request",
      startedAt: now,
      includeMicrophone: true,
      includeSystemAudio: false,
      rememberedAt: now,
    });

    forgetRewindClipOriginIfNoRequest("recording-no-request", 0);

    expect(getRewindClipOrigin("recording-no-request")).toBeNull();
  });

  it("retains origins until the pending request is completed or removed", () => {
    vi.setSystemTime(new Date("2026-10-15T12:00:00.000Z"));
    localStorageValues.set(
      "clips.rewindClipOrigins.v1",
      JSON.stringify({
        expired: {
          recordingId: "expired",
          startedAt: "2026-10-14T11:59:59.000Z",
          includeMicrophone: true,
          includeSystemAudio: false,
          rememberedAt: "2026-10-14T11:59:59.000Z",
        },
      }),
    );

    expect(getRewindClipOrigin("expired")).toMatchObject({
      recordingId: "expired",
      rememberedAt: "2026-10-14T11:59:59.000Z",
    });
  });

  it("keeps a new origin in memory when browser storage is unavailable", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("storage unavailable");
      },
      setItem: () => {
        throw new Error("storage full");
      },
      removeItem: (key: string) => localStorageValues.delete(key),
    });
    const now = new Date().toISOString();
    const origin = {
      recordingId: "memory-only",
      startedAt: now,
      includeMicrophone: true,
      includeSystemAudio: false,
      rememberedAt: now,
    };

    rememberRewindClipOrigin(origin);

    expect(getRewindClipOrigin("memory-only")).toEqual(origin);
  });

  it("reports unreadable browser storage instead of reporting no origin", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("access denied");
      },
      setItem: () => {
        throw new Error("access denied");
      },
      removeItem: () => {},
    });

    expect(() => getRewindClipOrigin("unknown")).toThrow(
      "Earlier screen-time capture details could not be read: access denied",
    );
  });

  it("requests earlier screen time for a hosted window recording", async () => {
    let originAtSuspension: ReturnType<typeof getRewindClipOrigin> = null;
    let originAtWarm: ReturnType<typeof getRewindClipOrigin> = null;
    let originAtCaptureStartRequest: ReturnType<typeof getRewindClipOrigin> =
      null;
    let startedAtCaptureStartRequest: string | null = null;
    const initialTime = new Date("2026-10-15T00:00:00.000Z");
    vi.setSystemTime(initialTime);
    const warmStarted = deferred<void>();
    const warm = deferred<void>();
    let acquiredAfterCountdown = false;
    let transcriptionStartedBeforeSuspension = false;
    const captureStartOrder: string[] = [];
    nativeCommands.set("rewind_capture_suspension_acquire", async () => {
      acquiredAfterCountdown = mocks.emit.mock.calls.some(
        ([name]) => name === "clips:countdown-done",
      );
      transcriptionStartedBeforeSuspension =
        mocks.transcribe.mock.calls.length > 0;
      captureStartOrder.push("rewind-suspended");
      originAtSuspension = getRewindClipOrigin(createdRecordingId());
      return { leaseId: "rewind-suspension", suspendedRewind: true };
    });
    nativeCommands.set("native_fullscreen_recording_warm", async () => {
      captureStartOrder.push("screen-warm");
      originAtWarm = getRewindClipOrigin(createdRecordingId());
      warmStarted.resolve(undefined);
      await warm.promise;
    });
    nativeCommands.set("native_fullscreen_recording_begin", async (args) => {
      captureStartOrder.push("begin");
      return nativeStartInfo(args);
    });
    mocks.transcribe.mockImplementationOnce(async () => {
      captureStartOrder.push("microphone");
      return capture();
    });
    const pending = startRecording({
      ...params,
      lookbackEnabled: true,
      onCaptureStartRequested: (recordingId) => {
        captureStartOrder.push("capture-start-requested");
        startedAtCaptureStartRequest = new Date().toISOString();
        originAtCaptureStartRequest = recordingId
          ? getRewindClipOrigin(recordingId)
          : null;
      },
    });
    await vi.advanceTimersByTimeAsync(3_600);
    await warmStarted.promise;
    expect(originAtSuspension).toBeNull();
    expect(originAtWarm).toBeNull();
    vi.setSystemTime(new Date(initialTime.getTime() + 90_000));
    warm.resolve(undefined);
    const handle = await pending;
    const recordingId = createdRecordingId();

    expect(mocks.emit).toHaveBeenCalledWith(
      "clips:recorder-session",
      expect.objectContaining({
        viewUrl: `${params.serverUrl}/r/${recordingId}`,
        recordingId,
        localOnly: false,
        lookbackEnabled: true,
      }),
    );
    expect(originAtCaptureStartRequest).toMatchObject({ recordingId });
    expect(originAtCaptureStartRequest?.startedAt).toBe(
      startedAtCaptureStartRequest,
    );
    expect(acquiredAfterCountdown).toBe(true);
    expect(transcriptionStartedBeforeSuspension).toBe(false);
    expect(captureStartOrder).toEqual([
      "rewind-suspended",
      "screen-warm",
      "microphone",
      "begin",
      "capture-start-requested",
    ]);
    const origin = getRewindClipOrigin(recordingId);
    if (!origin) throw new Error("recording origin was not saved");
    expect(origin).toMatchObject({
      recordingId,
      includeMicrophone: true,
      includeSystemAudio: true,
    });
    const commands = mocks.invoke.mock.calls.map(([command]) => command);
    expect(commands.indexOf("rewind_capture_suspension_acquire")).toBeLessThan(
      commands.indexOf("native_fullscreen_recording_warm"),
    );
    expect(commands.indexOf("native_fullscreen_recording_warm")).toBeLessThan(
      commands.indexOf("native_fullscreen_recording_begin"),
    );
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "context-1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await requestRecordingContext(
      { serverUrl: params.serverUrl, authToken: "" },
      {
        recordingId,
        seconds: 30,
        endedAt: origin.startedAt,
        deviceId: "device-1",
      },
    );
    const request = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/_agent-native/actions/request-recording-context"),
    );
    expect(JSON.parse(String(request?.[1]?.body))).toEqual({
      recordingId,
      seconds: 30,
      endedAt: origin.startedAt,
      deviceId: "device-1",
    });

    await handle.cancel();
    expect(getRewindClipOrigin(recordingId)).toBeNull();
  });

  it("forgets a recording origin when the recording is discarded for restart", async () => {
    const pending = startRecording({ ...params, lookbackEnabled: true });
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    const recordingId = createdRecordingId();

    expect(getRewindClipOrigin(recordingId)).not.toBeNull();
    await handle.discardForRestart();
    expect(getRewindClipOrigin(recordingId)).toBeNull();
  });

  it("does not remember a recording origin when earlier screen time is disabled", async () => {
    const pending = startRecording(params);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    const recordingId = createdRecordingId();

    expect(mocks.emit).toHaveBeenCalledWith(
      "clips:recorder-session",
      expect.objectContaining({
        viewUrl: `${params.serverUrl}/r/${recordingId}`,
        recordingId,
        localOnly: false,
        lookbackEnabled: false,
      }),
    );
    expect(getRewindClipOrigin(recordingId)).toBeNull();

    await handle.cancel();
  });

  it("does not remember a local-only Rewind folder as a hosted recording", async () => {
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    const onCaptureStartRequested = vi.fn();
    const pending = startRecording({
      ...params,
      source: "full-screen",
      localRecordingMode: "composed",
      lookbackEnabled: true,
      onCaptureStartRequested,
    });

    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    const [recordingId, captureIdentity] =
      onCaptureStartRequested.mock.calls[0] ?? [];

    expect(recordingId).toBeNull();
    expect(captureIdentity).toEqual(expect.any(String));
    expect(getRewindClipOrigin(captureIdentity)).toBeNull();
    expect(mocks.emit).toHaveBeenCalledWith(
      "clips:recorder-session",
      expect.objectContaining({
        viewUrl: null,
        localOnly: true,
        lookbackEnabled: false,
      }),
    );

    await handle.cancel();
  });

  it("does not remember a local-only native fallback folder as hosted", async () => {
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "incompatible",
      active: false,
    }));
    const onCaptureStartRequested = vi.fn();
    const pending = startRecording({
      ...params,
      source: "full-screen",
      localRecordingMode: "composed",
      lookbackEnabled: true,
      onCaptureStartRequested,
    });

    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    const [recordingId, captureIdentity] =
      onCaptureStartRequested.mock.calls[0] ?? [];

    expect(recordingId).toBeNull();
    expect(captureIdentity).toEqual(expect.any(String));
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(1);
    expect(getRewindClipOrigin(captureIdentity)).toBeNull();

    await handle.cancel();
  });

  it("skips the countdown overlay when the countdown is turned off", async () => {
    localStorageValues.set("clips:recording-countdown", "0");

    const handle = await startRecording(params);

    expect(calls("show_countdown")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(1);

    await handle.cancel();
  });

  it("starts the full countdown only after a slow overlay has presented", async () => {
    const overlay = deferred<number>();
    nativeCommands.set("show_countdown", async (args) => {
      const generation = await overlay.promise;
      const attemptId = (args as { attemptId?: string } | undefined)?.attemptId;
      await mocks.emit("clips:countdown-presented", {
        attemptId,
      });
      setTimeout(() => {
        void mocks.emit("clips:countdown-done", { attemptId, cause: "timer" });
      }, 3_600);
      return generation;
    });

    const pending = startRecording(params);
    await flush();
    expect(calls("show_countdown")).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(4_500);
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(0);
    overlay.resolve(1);
    await flush();
    await vi.advanceTimersByTimeAsync(3_600);

    const handle = await pending;
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    await handle.cancel();
  });

  it("waits for the start cue before beginning native capture", async () => {
    const cue = deferred<void>();
    const playBeforeCapture = vi.fn(async () => cue.promise);
    const audioCue = { playBeforeCapture, cleanup: vi.fn() };

    const pending = startRecording(params, audioCue);
    await vi.advanceTimersByTimeAsync(3_600);
    await flush();
    expect(playBeforeCapture).toHaveBeenCalledOnce();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);

    cue.resolve();
    const handle = await pending;
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    await handle.cancel();
  });

  it("does not activate Rewind capture when startup is aborted during the cue", async () => {
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    const cue = deferred<void>();
    const controller = new AbortController();
    const audioCue = {
      playBeforeCapture: vi.fn(async () => cue.promise),
      cleanup: vi.fn(),
    };
    const pending = startRecording(
      {
        ...params,
        source: "full-screen",
        localRecordingMode: "composed",
        signal: controller.signal,
      },
      audioCue,
    );
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });

    await vi.advanceTimersByTimeAsync(3_600);
    await flush();
    expect(audioCue.playBeforeCapture).toHaveBeenCalledOnce();

    controller.abort();
    await failed;
    cue.resolve();
    await flush();

    expect(calls("rewind_clip_start")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
  });

  it("marks Rewind capture as requested after its start IPC resolves", async () => {
    const rewindStart = deferred<void>();
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    nativeCommands.set("rewind_clip_start", () => rewindStart.promise);
    const onCaptureStartRequested = vi.fn();
    const pending = startRecording({
      ...params,
      source: "full-screen",
      onCaptureStartRequested,
    });

    await vi.advanceTimersByTimeAsync(3_600);
    await flush();

    expect(calls("rewind_clip_start")).toHaveLength(1);
    expect(onCaptureStartRequested).not.toHaveBeenCalled();

    rewindStart.resolve();
    const handle = await pending;
    expect(onCaptureStartRequested).toHaveBeenCalledWith(createdRecordingId());
    await handle.cancel();
  });

  it("fails cleanly when native countdown presentation stalls", async () => {
    const overlay = deferred<number>();
    const createResponse = deferred<Response>();
    nativeCommands.set("show_countdown", () => overlay.promise);
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/create-recording")) return createResponse.promise;
      return new Response("{}", { status: 200 });
    });

    const pending = startRecording(params);
    const failed = expect(pending).rejects.toMatchObject({
      name: "TimeoutError",
    });
    await flush();
    const id = createdRecordingId();
    await vi.advanceTimersByTimeAsync(10_000);
    await failed;

    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_cancel")).toHaveLength(0);

    createResponse.resolve(
      new Response(
        JSON.stringify({ result: { id, uploadMode: "streaming" } }),
        { status: 200 },
      ),
    );
    await flush();
    const abortCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes(`/api/uploads/${id}/abort`),
    );
    expect(abortCalls).toHaveLength(1);
    expect(String(abortCalls[0][1]?.body)).toContain(
      '"failureCode":"upload_failed"',
    );
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(0);
    expect(mocks.transcribe).not.toHaveBeenCalled();

    const hideCallsBeforeLateResolution = calls("hide_recording_chrome").length;
    overlay.resolve(1);
    await flush();
    expect(calls("dismiss_countdown_for_generation")).toContainEqual([
      "dismiss_countdown_for_generation",
      { generation: 1 },
    ]);
    expect(calls("hide_recording_chrome")).toHaveLength(
      hideCallsBeforeLateResolution,
    );
  });

  it("does not prepare Rewind after its concurrent countdown fails", async () => {
    const overlay = deferred<number>();
    const createResponse = deferred<Response>();
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    nativeCommands.set("show_countdown", () => overlay.promise);
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/create-recording")) return createResponse.promise;
      return new Response("{}", { status: 200 });
    });

    const pending = startRecording({ ...params, source: "full-screen" });
    const failed = expect(pending).rejects.toMatchObject({
      name: "TimeoutError",
    });
    await flush();
    const id = createdRecordingId();
    await vi.advanceTimersByTimeAsync(10_000);

    createResponse.resolve(
      new Response(
        JSON.stringify({ result: { id, uploadMode: "streaming" } }),
        { status: 200 },
      ),
    );
    await failed;
    await flush();

    expect(calls("rewind_clip_prepare")).toHaveLength(0);
    expect(mocks.transcribe).not.toHaveBeenCalled();
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).includes(`/api/uploads/${id}/abort`),
      ),
    ).toHaveLength(1);
  });

  it("scopes late Rewind cleanup to the canceled startup attempt", async () => {
    const prepare = deferred<unknown>();
    const controller = new AbortController();
    let activeStartupId: string | null = null;
    let prepareAttempts = 0;
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    nativeCommands.set("rewind_clip_prepare", (args) => {
      const startupId = (args as { startupId: string }).startupId;
      prepareAttempts += 1;
      if (prepareAttempts === 1) return prepare.promise;
      activeStartupId = startupId;
      return Promise.resolve({ compatibility: "compatible", active: false });
    });
    nativeCommands.set("rewind_clip_cancel", async (args) => {
      const startupId = (args as { startupId: string }).startupId;
      if (activeStartupId === startupId) activeStartupId = null;
    });

    const pending = startRecording({
      ...params,
      source: "full-screen",
      localRecordingMode: "composed",
      signal: controller.signal,
    });
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });
    await flush();
    expect(calls("rewind_clip_prepare")).toHaveLength(1);

    controller.abort();
    await failed;
    const firstStartupId = (
      calls("rewind_clip_prepare")[0][1] as { startupId: string }
    ).startupId;

    const retry = startRecording({
      ...params,
      source: "full-screen",
      localRecordingMode: "composed",
    });
    await vi.advanceTimersByTimeAsync(3_600);
    const retryHandle = await retry;
    const retryStartupId = (
      calls("rewind_clip_prepare")[1][1] as { startupId: string }
    ).startupId;
    expect(activeStartupId).toBe(retryStartupId);

    prepare.resolve({ compatibility: "compatible", active: true });
    await flush();

    expect(calls("rewind_clip_cancel")).toContainEqual([
      "rewind_clip_cancel",
      { startupId: firstStartupId },
    ]);
    expect(activeStartupId).toBe(retryStartupId);

    await retryHandle.cancel();
    expect(activeStartupId).toBeNull();
  });

  it("cancels Rewind countdown while event listeners are still registering", async () => {
    const listenerRegistration = deferred<void>();
    mocks.listen.mockImplementation(async (name, callback) => {
      if (
        name === "clips:countdown-done" ||
        name === "clips:countdown-cancel"
      ) {
        await listenerRegistration.promise;
      }
      const callbacks = handlers.get(name) ?? new Set();
      callbacks.add(callback);
      handlers.set(name, callbacks);
      return () => callbacks.delete(callback);
    });
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/create-recording")
        ? new Response("Unavailable", { status: 503 })
        : new Response("{}", { status: 200 }),
    );

    const pending = startRecording({ ...params, source: "full-screen" });
    const failed = expect(pending).rejects.toThrow("SERVER_UNAVAILABLE");
    await flush();

    listenerRegistration.resolve();
    await failed;

    expect(calls("show_countdown")).toHaveLength(0);
  });

  it("fails startup when the visible countdown never completes", async () => {
    nativeCommands.set("show_countdown", async (args) => {
      const attemptId = (args as { attemptId?: string } | undefined)?.attemptId;
      setTimeout(() => {
        void mocks.emit("clips:countdown-presented", { attemptId });
      }, 0);
      return 1;
    });

    const pending = startRecording(params);
    const failed = expect(pending).rejects.toThrow(
      "timeout waiting for clips:countdown-done",
    );
    await flush();
    await vi.advanceTimersByTimeAsync(5_000);
    await failed;

    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_cancel").length).toBeGreaterThan(
      0,
    );
  });

  it("creates and warms with the selected native mic while hidden WebKit cannot acquire audio", async () => {
    const pending = startRecording(params);
    await flush();
    expect(fetchMock).toHaveBeenCalled();
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(calls("native_fullscreen_recording_warm")[0][1]).toMatchObject({
      micDeviceId: params.micId,
      micDeviceLabel: params.micLabel,
      includeAudio: true,
    });
    expect(calls("native_fullscreen_recording_begin")[0][1]).toMatchObject({
      micDeviceId: params.micId,
      micDeviceLabel: params.micLabel,
    });
    expect(mocks.emit).toHaveBeenCalledWith("clips:toolbar-enabled", true);
    await handle.cancel();
  });

  it("includes the camera bubble in selected-window native capture", async () => {
    const pending = startRecording({
      ...params,
      mode: "screen-camera",
      cameraOn: true,
      micOn: false,
      systemAudioOn: false,
    });

    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;

    expect(calls("native_fullscreen_recording_warm")[0][1]).toMatchObject({
      includeCameraOverlay: true,
    });
    expect(calls("native_fullscreen_recording_begin")[0][1]).toMatchObject({
      includeCameraOverlay: true,
    });
    await handle.cancel();
  });

  it("asks native capture for rich recording tracks only when told to", async () => {
    const pending = startRecording(params);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;

    expect(calls("native_fullscreen_recording_begin")[0][1]).toMatchObject({
      richTracks: false,
    });
    await handle.cancel();
  });

  it("passes the Rich recordings lab choice to native begin", async () => {
    const pending = startRecording({ ...params, richTracks: true });
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;

    expect(calls("native_fullscreen_recording_begin")[0][1]).toMatchObject({
      richTracks: true,
    });
    await handle.cancel();
  });

  it("sizes each take for the storage its own create response names", async () => {
    for (const mode of ["own", "hosted"]) {
      createStorageMode = mode;
      const pending = startRecording(params);
      await vi.advanceTimersByTimeAsync(3_600);
      const handle = await pending;
      await handle.cancel();
    }

    expect(
      calls("native_fullscreen_recording_warm").map(([, args]) => args),
    ).toMatchObject([{ ownStorage: true }, { ownStorage: false }]);
    expect(
      calls("native_fullscreen_recording_begin").map(([, args]) => args),
    ).toMatchObject([{ ownStorage: true }, { ownStorage: false }]);
  });

  it("names the bubble's camera to native begin for its rich recording track", async () => {
    const pending = startRecording({
      ...params,
      mode: "screen-camera",
      cameraOn: true,
      cameraLabel: "FaceTime HD Camera",
      micOn: false,
      systemAudioOn: false,
      richTracks: true,
    });
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;

    expect(calls("native_fullscreen_recording_begin")[0][1]).toMatchObject({
      hasCamera: true,
      cameraLabel: "FaceTime HD Camera",
    });
    await handle.cancel();
  });

  it("names no camera to native begin without rich tracks", async () => {
    const pending = startRecording({
      ...params,
      mode: "screen-camera",
      cameraOn: true,
      cameraLabel: "FaceTime HD Camera",
      micOn: false,
      systemAudioOn: false,
    });
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;

    const begin = calls("native_fullscreen_recording_begin")[0][1] as {
      cameraLabel?: string;
    };
    expect(begin.cameraLabel).toBeUndefined();
    await handle.cancel();
  });

  it("names no camera to native begin when the camera is off", async () => {
    const pending = startRecording({
      ...params,
      cameraLabel: "FaceTime HD Camera",
      richTracks: true,
    });
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;

    const begin = calls("native_fullscreen_recording_begin")[0][1] as {
      cameraLabel?: string;
    };
    expect(begin.cameraLabel).toBeUndefined();
    await handle.cancel();
  });

  it("ignores a native stop event tagged for another recording", async () => {
    const pending = startRecording({
      ...params,
      mode: "screen-camera",
      cameraOn: true,
      micOn: false,
      systemAudioOn: false,
    });

    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    const recordingId = createdRecordingId();

    for (const payload of [
      { recordingId: `${recordingId}-stale` },
      { recordingId: null },
      {},
      "stale-recording",
    ]) {
      await mocks.emit("clips:recorder-stop", payload);
      await flush();
    }

    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      0,
    );
    await handle.cancel();
  });

  it("cleans up a failed server create and enables capture and toolbar on retry", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("Unavailable", { status: 503 }),
    );
    const first = startRecording(params);
    const failed = expect(first).rejects.toThrow("SERVER_UNAVAILABLE");
    await flush();
    await failed;
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_cancel")).toHaveLength(0);
    expect(mocks.emit).not.toHaveBeenCalledWith("clips:toolbar-enabled", true);

    const retry = startRecording(params);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await retry;
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(mocks.emit).toHaveBeenCalledWith("clips:toolbar-enabled", true);
    expect(calls("native_fullscreen_recording_cancel")).toHaveLength(0);
    await handle.cancel();
  });

  it("retries a raced abort and forwards the desktop auth token", async () => {
    let abortAttempts = 0;
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/create-recording")) {
        throw new TypeError("network unavailable");
      }
      if (url.endsWith("/abort")) {
        abortAttempts += 1;
        return new Response("{}", { status: abortAttempts === 1 ? 404 : 200 });
      }
      return new Response("{}", { status: 200 });
    });
    const pending = startRecording({ ...params, authToken: "desktop-token" });
    const failed = expect(pending).rejects.toThrow("SERVER_UNAVAILABLE");

    await flush();
    const id = createdRecordingId();
    const abortCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes(`/api/uploads/${id}/abort`),
    );
    expect(abortCalls).toHaveLength(1);
    const firstAbort = abortCalls.at(0);
    if (!firstAbort) throw new Error("expected initial abort request");
    const requestOptions = firstAbort[1];
    if (!requestOptions || !(requestOptions.headers instanceof Headers)) {
      throw new Error("expected abort request headers");
    }
    expect(requestOptions.headers.get("Authorization")).toBe(
      "Bearer desktop-token",
    );

    await vi.advanceTimersByTimeAsync(250);
    await failed;

    const retriedAbortCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes(`/api/uploads/${id}/abort`),
    );
    expect(retriedAbortCalls).toHaveLength(2);
    expect(
      retriedAbortCalls.every(([, options]) =>
        String(options?.body).includes('"failureCode":"upload_failed"'),
      ),
    ).toBe(true);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
  });

  it("marks native capture as requested after its begin IPC response arrives", async () => {
    const begin = deferred<ReturnType<typeof nativeStartInfo>>();
    nativeCommands.set(
      "native_fullscreen_recording_begin",
      () => begin.promise,
    );
    const onCaptureStartRequested = vi.fn();
    const pending = startRecording({ ...params, onCaptureStartRequested });

    await vi.advanceTimersByTimeAsync(3_600);

    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(onCaptureStartRequested).not.toHaveBeenCalled();

    begin.resolve(nativeStartInfo({ recordingId: createdRecordingId() }));
    const handle = await pending;
    expect(onCaptureStartRequested).toHaveBeenCalledWith(
      createdRecordingId(),
      createdRecordingId(),
    );
    await handle.cancel();
  });

  it("keeps system-default mic selection unpinned", async () => {
    const pending = startRecording({
      ...params,
      micId: undefined,
      micLabel: undefined,
    });
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    expect(calls("native_fullscreen_recording_begin")[0][1]).toMatchObject({
      micDeviceId: null,
      micDeviceLabel: null,
    });
    await handle.cancel();
  });

  it("preserves an explicit ID without a label and propagates native selection failure", async () => {
    const failure = new Error(
      "Selected microphone 'webkit-selected-id' is not available to ScreenCaptureKit.",
    );
    nativeCommands.set("native_fullscreen_recording_begin", async () => {
      throw failure;
    });
    const onCaptureStartFailed = vi.fn();
    const pending = startRecording({
      ...params,
      lookbackEnabled: true,
      micLabel: undefined,
      onCaptureStartFailed,
    });
    const failed = expect(pending).rejects.toBe(failure);
    await vi.advanceTimersByTimeAsync(3_600);
    await failed;
    await flush();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(getRewindClipOrigin(createdRecordingId())).toBeNull();
    expect(onCaptureStartFailed).toHaveBeenCalledExactlyOnceWith(
      createdRecordingId(),
    );
    expect(calls("native_fullscreen_recording_begin")[0][1]).toMatchObject({
      micDeviceId: params.micId,
      micDeviceLabel: null,
    });
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("waits for countdown completion before native warm starts", async () => {
    const warm = deferred<void>();
    const startupEvents: string[] = [];
    const onCaptureIdentityAvailable = vi.fn((recordingId: string) => {
      startupEvents.push(`identity:${recordingId}`);
    });
    nativeCommands.set("native_fullscreen_recording_warm", (args) => {
      const recordingId = (args as { recordingId: string }).recordingId;
      startupEvents.push(`warm:${recordingId}`);
      return warm.promise;
    });
    nativeCommands.set("show_countdown", async (_args) => {
      setTimeout(() => {
        void mocks.emit("clips:countdown-done", {
          attemptId: "stale-countdown-attempt",
          cause: "timer",
        });
        void mocks.emit("clips:countdown-cancel", {
          attemptId: "stale-countdown-attempt",
          cause: "escape",
        });
      }, 3_600);
      return 1;
    });
    const pending = startRecording({ ...params, onCaptureIdentityAvailable });
    await flush();
    const recordingId = createdRecordingId();
    expect(onCaptureIdentityAvailable).toHaveBeenCalledWith(recordingId);
    expect(startupEvents).toEqual([`identity:${recordingId}`]);
    expect(calls("show_countdown")).toHaveLength(1);
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(mocks.transcribe).not.toHaveBeenCalled();

    const attemptId = (calls("show_countdown")[0][1] as { attemptId: string })
      .attemptId;
    await mocks.emit("clips:countdown-presented", {
      attemptId: "stale-countdown-attempt",
    });
    await vi.advanceTimersByTimeAsync(300);
    await flush();
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(0);

    await mocks.emit("clips:countdown-presented", { attemptId });
    await flush();
    expect(startupEvents).toEqual([`identity:${recordingId}`]);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(0);
    await mocks.emit("clips:countdown-done", { attemptId, cause: "timer" });
    await flush();
    expect(startupEvents).toEqual([
      `identity:${recordingId}`,
      `warm:${recordingId}`,
    ]);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    warm.resolve();
    await flush();
    const handle = await pending;
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    await handle.cancel();
  });

  it("propagates warm failure without beginning a fallback capture", async () => {
    const failure = new Error("Selected microphone is unavailable");
    nativeCommands.set("rewind_capture_suspension_acquire", async () => ({
      leaseId: "warm-failure-suspension",
      suspendedRewind: true,
    }));
    nativeCommands.set("native_fullscreen_recording_warm", async () => {
      throw failure;
    });
    const pending = startRecording({ ...params, lookbackEnabled: true });
    const failed = expect(pending).rejects.toBe(failure);
    await flush();
    await vi.advanceTimersByTimeAsync(3_600);
    await failed;
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("rewind_capture_suspension_release")).toEqual([
      [
        "rewind_capture_suspension_release",
        { leaseId: "warm-failure-suspension" },
      ],
    ]);
    expect(getRewindClipOrigin(createdRecordingId())).toBeNull();
    expect(mocks.transcribe).not.toHaveBeenCalled();
    expect(mocks.emit).not.toHaveBeenCalledWith("clips:toolbar-enabled", true);
  });

  it("starts transcription after the countdown and retains the capture", async () => {
    const transcription = deferred<TranscriptionCapture>();
    const transcript = capture();
    mocks.transcribe.mockReturnValueOnce(transcription.promise);
    const pending = startRecording(params);
    await flush();
    expect(calls("show_countdown")).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(3_600);
    await flush();
    expect(mocks.transcribe).toHaveBeenCalledOnce();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    transcription.resolve(transcript);
    await flush();
    const handle = await pending;
    expect(transcript.cancel).not.toHaveBeenCalled();
    expect(transcript.resetTimeline).toHaveBeenCalledOnce();
    await handle.cancel();
    expect(transcript.cancel).toHaveBeenCalledOnce();
  });

  it("does not start transcription or begin after cancellation during warm", async () => {
    const warm = deferred<void>();
    nativeCommands.set("rewind_capture_suspension_acquire", async () => ({
      leaseId: "warm-cancel-suspension",
      suspendedRewind: true,
    }));
    nativeCommands.set("native_fullscreen_recording_warm", () => warm.promise);
    const controller = new AbortController();
    const pending = startRecording({ ...params, signal: controller.signal });
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });
    await flush();
    expect(calls("show_countdown")).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(3_600);
    await flush();
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(1);
    controller.abort();
    await flush();
    warm.resolve();
    await failed;
    expect(mocks.transcribe).not.toHaveBeenCalled();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("rewind_capture_suspension_release")).toEqual([
      [
        "rewind_capture_suspension_release",
        { leaseId: "warm-cancel-suspension" },
      ],
    ]);
    const cancels = calls("native_fullscreen_recording_cancel");
    expect(cancels.length).toBeGreaterThan(0);
    for (const [, args] of cancels) {
      expect(args).toMatchObject({
        expectedRecordingId: createdRecordingId(),
        confirmTeardown: false,
      });
    }
  });

  it("starts a bounded take cold and ends its startup on abort without waiting for the recorder", async () => {
    const begin = deferred<unknown>();
    nativeCommands.set(
      "native_fullscreen_recording_begin",
      () => begin.promise,
    );
    const controller = new AbortController();
    const pending = startRecording({
      ...params,
      maxDurationMs: 30_000,
      signal: controller.signal,
    });
    const settled = pending.catch((error: unknown) => error);
    await flush();
    await vi.advanceTimersByTimeAsync(3_600);
    await flush();
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    controller.abort();
    expect(await settled).toMatchObject({ name: "AbortError" });

    const cancels = calls("native_fullscreen_recording_cancel");
    expect(cancels.length).toBeGreaterThan(0);
    for (const [, args] of cancels) {
      expect(args).toMatchObject({
        expectedRecordingId: createdRecordingId(),
        confirmTeardown: true,
      });
    }
    begin.reject(new Error("Recording cancelled while starting."));
  });

  it("reports a bounded take whose native teardown is unconfirmed", async () => {
    const begin = deferred<unknown>();
    nativeCommands.set(
      "native_fullscreen_recording_begin",
      () => begin.promise,
    );
    nativeCommands.set("native_fullscreen_recording_cancel", async () => {
      throw new Error("Native recording teardown could not be confirmed.");
    });
    const controller = new AbortController();
    const pending = startRecording({
      ...params,
      maxDurationMs: 30_000,
      signal: controller.signal,
    });
    const settled = pending.catch((error: unknown) => error);
    await flush();
    await vi.advanceTimersByTimeAsync(3_600);
    await flush();
    controller.abort();
    expect(await settled).toMatchObject({
      name: "RecordingTeardownUnconfirmedError",
    });
    begin.reject(new Error("Recording cancelled while starting."));
  });

  function trashRequests() {
    return fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith("/trash-recording"),
    );
  }

  async function startBoundedTake(overrides: Partial<StartParams> = {}) {
    const pending = startRecording({
      ...params,
      maxDurationMs: 30_000,
      displayId: 7,
      ...overrides,
    });
    const settled = pending.catch((error: unknown) => error);
    await flush();
    await vi.advanceTimersByTimeAsync(3_600);
    await flush();
    return { pending, settled };
  }

  it("never begins a bounded take its capture host refuses and removes its Clip", async () => {
    const refusal = new Error("Capture was stopped before the recorder began.");
    refusal.name = "CaptureStartAbortedError";
    const confirmBegin = vi.fn(async () => {
      throw refusal;
    });

    const { settled } = await startBoundedTake({ confirmBegin });

    expect(await settled).toBe(refusal);
    expect(confirmBegin).toHaveBeenCalledOnce();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_cancel")).toContainEqual([
      "native_fullscreen_recording_cancel",
      { expectedRecordingId: createdRecordingId(), confirmTeardown: true },
    ]);
    const trashed = trashRequests();
    expect(trashed).toHaveLength(1);
    expect(JSON.parse(String(trashed[0][1]?.body))).toEqual({
      id: createdRecordingId(),
    });
  });

  it("begins a bounded take on its armed screen only after its capture host confirms", async () => {
    const confirmBegin = vi.fn(async () => {
      expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    });

    const { pending } = await startBoundedTake({ confirmBegin });
    const handle = await pending;

    expect(confirmBegin).toHaveBeenCalledOnce();
    expect(calls("native_fullscreen_recording_begin")[0][1]).toMatchObject({
      recordingId: createdRecordingId(),
      maxDurationMs: 30_000,
      displayId: 7,
    });
    await handle.cancel();
  });

  it("reports a bounded take whose armed screen is gone as display_unavailable", async () => {
    nativeCommands.set("native_fullscreen_recording_begin", async () => {
      throw new Error(
        "display_unavailable: The screen armed for agent capture is no longer connected.",
      );
    });

    const { settled } = await startBoundedTake();

    expect(await settled).toMatchObject({
      name: "NativeCaptureDisplayUnavailableError",
      code: "display_unavailable",
    });
    expect(trashRequests()).toHaveLength(1);
  });

  it("discards a bounded take only after native teardown and Clip removal finish", async () => {
    const { pending } = await startBoundedTake();
    const handle = await pending;

    await handle.cancel();

    const cancels = calls("native_fullscreen_recording_cancel");
    expect(cancels[cancels.length - 1]?.[1]).toMatchObject({
      expectedRecordingId: createdRecordingId(),
      confirmTeardown: true,
    });
    const trashed = trashRequests();
    expect(trashed).toHaveLength(1);
    expect(JSON.parse(String(trashed[0][1]?.body))).toEqual({
      id: createdRecordingId(),
    });
  });

  it("fails a bounded discard whose Clip could not be removed", async () => {
    const { pending } = await startBoundedTake();
    const handle = await pending;
    trashRecordingStatus = 503;

    await expect(handle.cancel()).rejects.toThrow(
      `its Clip ${createdRecordingId()} could not be removed`,
    );
  });

  it("removes the Clip of a bounded take that stopped before its discard", async () => {
    const { pending } = await startBoundedTake();
    const handle = await pending;
    nativeCommands.set(
      "native_fullscreen_recording_stop_and_upload",
      async () => ({ recordingId: createdRecordingId() }),
    );

    const stopped = handle.stop();
    const discarded = handle.cancel();
    await vi.advanceTimersByTimeAsync(16_000);

    await expect(stopped).resolves.toMatchObject({
      recordingId: createdRecordingId(),
    });
    await expect(discarded).resolves.toBeUndefined();
    const trashed = trashRequests();
    expect(trashed).toHaveLength(1);
    expect(JSON.parse(String(trashed[0][1]?.body))).toEqual({
      id: createdRecordingId(),
    });
  });

  it("reports a bounded discard whose native teardown is unconfirmed without removing the Clip", async () => {
    const { pending } = await startBoundedTake();
    const handle = await pending;
    nativeCommands.set("native_fullscreen_recording_cancel", async () => {
      throw new Error(
        "Native recording teardown could not be confirmed: stream stop failed",
      );
    });

    await expect(handle.cancel()).rejects.toMatchObject({
      name: "RecordingTeardownUnconfirmedError",
    });
    expect(trashRequests()).toHaveLength(0);
  });

  it("treats a take its duration watchdog saved locally as final", async () => {
    const { pending } = await startBoundedTake();
    const handle = await pending;
    nativeCommands.set(
      "native_fullscreen_recording_stop_and_upload",
      async () => {
        throw new Error(
          "native_take_saved_locally: The take reached its time limit and was saved on this device in /tmp/clips instead of uploading.",
        );
      },
    );

    const stopped = handle.stop().catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(16_000);

    expect(await stopped).toMatchObject({
      name: "NativeTakeSavedLocallyError",
      code: "native_take_saved_locally",
    });
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      1,
    );
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).endsWith("/interrupt"),
      ),
    ).toHaveLength(0);
  });

  it("cancels transcription that resolves after startup abort and permits a later retry", async () => {
    const transcription = deferred<TranscriptionCapture>();
    const transcript = capture();
    mocks.transcribe.mockReturnValueOnce(transcription.promise);
    const controller = new AbortController();
    const first = startRecording({ ...params, signal: controller.signal });
    const failed = expect(first).rejects.toMatchObject({ name: "AbortError" });
    await flush();
    await vi.advanceTimersByTimeAsync(3_600);
    await flush();
    expect(mocks.transcribe).toHaveBeenCalledTimes(1);
    controller.abort();
    await failed;
    transcription.resolve(transcript);
    await flush();
    expect(transcript.cancel).toHaveBeenCalledOnce();
    expect(mocks.transcribe).toHaveBeenCalledTimes(1);
    const second = startRecording(params);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await second;
    expect(mocks.transcribe).toHaveBeenCalledTimes(2);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(transcript.cancel).toHaveBeenCalledOnce();
    expect(mocks.emit).toHaveBeenCalledWith("clips:toolbar-enabled", true);
    expect(getUserMedia).not.toHaveBeenCalled();
    await handle.cancel();
  });

  it("holds a retry until the abandoned start's take is stopped, so its stop cannot end the new recording", async () => {
    const begin = deferred<void>();
    nativeCommands.set(
      "native_fullscreen_recording_begin",
      () => begin.promise,
    );
    const controller = new AbortController();
    const first = startRecording({ ...params, signal: controller.signal });
    const failed = expect(first).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(3_600);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    controller.abort();
    await failed;
    await flush();
    expect(mocks.emit).not.toHaveBeenCalledWith("clips:toolbar-enabled", true);

    // Stop, then start again at once while the old begin is still pending.
    nativeCommands.delete("native_fullscreen_recording_begin");
    const second = startRecording(params);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls("show_countdown")).toHaveLength(1);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);

    // The old begin lands: its take is stopped and saved first, and only then
    // does the new start run.
    begin.resolve();
    await flush();
    await flush();
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      1,
    );
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await second;
    expect(calls("show_countdown")).toHaveLength(2);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(2);
    const order = mocks.invoke.mock.calls
      .map(([name]) => name as string)
      .filter(
        (name) =>
          name === "native_fullscreen_recording_stop_and_upload" ||
          name === "native_fullscreen_recording_begin",
      );
    expect(order).toEqual([
      "native_fullscreen_recording_begin",
      "native_fullscreen_recording_stop_and_upload",
      "native_fullscreen_recording_begin",
    ]);
    expect(mocks.emit).toHaveBeenCalledWith("clips:toolbar-enabled", true);
    await handle.cancel();
  });

  it("leaves the new recording running when the abandoned take's stop reaches native capture after it began", async () => {
    vi.resetModules();
    const { startRecording } = await import("./recorder");
    let activeTake: string | null = null;
    const beganTakes: string[] = [];
    const endedTakes: string[] = [];
    const firstBegin = deferred<void>();
    nativeCommands.set("native_fullscreen_recording_begin", async (args) => {
      const { recordingId } = args as { recordingId: string };
      if (beganTakes.length === 0) await firstBegin.promise;
      beganTakes.push(recordingId);
      activeTake = recordingId;
      return nativeStartInfo(args);
    });
    const delayedStop = deferred<void>();
    let stopsReceived = 0;
    nativeCommands.set(
      "native_fullscreen_recording_stop_and_upload",
      async (args) => {
        const { recordingId, expectedRecordingId } = args as {
          recordingId: string;
          expectedRecordingId?: string;
        };
        stopsReceived += 1;
        if (stopsReceived === 1) await delayedStop.promise;
        if (
          expectedRecordingId !== undefined &&
          expectedRecordingId !== activeTake
        ) {
          throw new Error(
            `Native recording ownership changed before stop: ${expectedRecordingId}.`,
          );
        }
        if (activeTake) endedTakes.push(activeTake);
        activeTake = null;
        return { recordingId, durationMs: 1_000 };
      },
    );
    const controller = new AbortController();
    const first = startRecording({ ...params, signal: controller.signal });
    const failed = expect(first).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(3_600);
    controller.abort();
    await failed;

    const second = startRecording(params);
    firstBegin.resolve();
    await vi.advanceTimersByTimeAsync(100);
    expect(stopsReceived).toBe(1);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await second;
    expect(beganTakes).toHaveLength(2);
    const [abandonedTake, newTake] = beganTakes;
    expect(activeTake).toBe(newTake);

    delayedStop.resolve();
    await vi.advanceTimersByTimeAsync(100);
    expect(
      calls("native_fullscreen_recording_stop_and_upload")[0]?.[1],
    ).toEqual(expect.objectContaining({ expectedRecordingId: abandonedTake }));
    expect(endedTakes).toEqual([]);
    expect(activeTake).toBe(newTake);

    const stopping = handle.stop();
    await vi.advanceTimersByTimeAsync(1_000);
    await stopping;
    expect(endedTakes).toEqual([newTake]);
  });

  it("names its Rewind take on every stop, so a late one cannot end the next take", async () => {
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    const startupIds = () =>
      calls("rewind_clip_prepare").map(
        ([, args]) => (args as { startupId: string }).startupId,
      );

    const hosted = startRecording({ ...params, source: "full-screen" });
    await vi.advanceTimersByTimeAsync(3_600);
    await (await hosted).stop().catch(() => {});
    const local = startRecording({
      ...params,
      source: "full-screen",
      localRecordingMode: "composed",
    });
    await vi.advanceTimersByTimeAsync(3_600);
    await (await local).stop().catch(() => {});

    const [hostedStartup, localStartup] = startupIds();
    expect(hostedStartup).toEqual(expect.any(String));
    expect(localStartup).toEqual(expect.any(String));
    expect(localStartup).not.toBe(hostedStartup);
    expect(calls("rewind_clip_stop_and_upload")).toEqual([
      [
        "rewind_clip_stop_and_upload",
        expect.objectContaining({ expectedStartupId: hostedStartup }),
      ],
    ]);
    expect(calls("rewind_clip_stop_and_save")).toEqual([
      [
        "rewind_clip_stop_and_save",
        expect.objectContaining({ expectedStartupId: localStartup }),
      ],
    ]);
  });

  it("blocks a retry with a visible error while an abandoned take is still not stopped, and saves that take", async () => {
    const begin = deferred<void>();
    nativeCommands.set(
      "native_fullscreen_recording_begin",
      () => begin.promise,
    );
    const controller = new AbortController();
    const first = startRecording({ ...params, signal: controller.signal });
    const failed = expect(first).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(3_600);
    controller.abort();
    await failed;
    nativeCommands.delete("native_fullscreen_recording_begin");

    // The old take's stop stalls before it reaches the native stop command.
    const chrome = deferred<void>();
    nativeCommands.set("hide_recording_chrome", () => chrome.promise);
    const second = startRecording(params);
    const blocked = expect(second).rejects.toMatchObject({
      name: "PreviousRecordingStillStoppingError",
    });
    begin.resolve();
    await flush();
    await vi.advanceTimersByTimeAsync(90_000);
    await blocked;
    // No new capture was started over the unsaved take.
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(calls("show_countdown")).toHaveLength(1);

    // The old stop continues and saves the abandoned take.
    nativeCommands.delete("hide_recording_chrome");
    chrome.resolve();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      1,
    );

    // Once it has been stopped, a retry starts normally.
    const third = startRecording(params);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await third;
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(2);
    await handle.cancel();
  });

  it("retries an abandoned take's stop that failed before it was sent, and starts once it is sent", async () => {
    // Uses a fresh copy of the module so its start barrier cannot leak into
    // the other tests.
    vi.resetModules();
    const { startRecording } = await import("./recorder");
    const begin = deferred<void>();
    nativeCommands.set(
      "native_fullscreen_recording_begin",
      () => begin.promise,
    );
    const controller = new AbortController();
    const first = startRecording({ ...params, signal: controller.signal });
    const failed = expect(first).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(3_600);
    controller.abort();
    await failed;
    nativeCommands.delete("native_fullscreen_recording_begin");

    // The late stop fails before the native stop command is sent.
    const listen = mocks.listen.getMockImplementation();
    if (!listen) throw new Error("listen mock has no implementation");
    mocks.listen.mockImplementation(async (name, callback) => {
      if (name === "clips:native-recording-finalized") {
        throw new Error("listener registration failed");
      }
      return listen(name, callback);
    });
    begin.resolve();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      0,
    );

    // The session may still be running. The next start retries that stop;
    // it fails again, so the start fails visibly without a countdown or a
    // begin over the old session.
    await expect(startRecording(params)).rejects.toMatchObject({
      name: "PreviousRecordingStillStoppingError",
    });
    expect(calls("show_countdown")).toHaveLength(1);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      0,
    );

    // The listener works again: the next start's retry sends the stop, the
    // abandoned take is saved, and the new recording starts normally.
    mocks.listen.mockImplementation(listen);
    const third = startRecording(params);
    await vi.advanceTimersByTimeAsync(100);
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      1,
    );
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await third;
    expect(calls("show_countdown")).toHaveLength(2);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(2);
    await handle.cancel();
  });

  it("keeps the live-session timer running after a stop that failed before dispatch, so the retry works", async () => {
    const pending = startRecording(params);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    const listen = mocks.listen.getMockImplementation();
    if (!listen) throw new Error("listen mock has no implementation");
    mocks.listen.mockImplementation(async (name, callback) => {
      if (name === "clips:native-recording-finalized") {
        throw new Error("listener registration failed");
      }
      return listen(name, callback);
    });
    const stateEmits = () =>
      mocks.emit.mock.calls.filter(([name]) => name === "clips:recorder-state")
        .length;

    await expect(handle.stop()).rejects.toThrow("listener registration failed");
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      0,
    );
    // Capture is still running: its elapsed-time timer was not torn down.
    const before = stateEmits();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(stateEmits()).toBeGreaterThan(before);

    // The retry sends the stop and only then tears the timer down.
    mocks.listen.mockImplementation(listen);
    void handle.stop();
    await vi.advanceTimersByTimeAsync(100);
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      1,
    );
    const afterStop = stateEmits();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(stateEmits()).toBe(afterStop);
  });

  it("retries an abandoned Rewind take's stop that failed before it was sent", async () => {
    vi.resetModules();
    const { startRecording } = await import("./recorder");
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    const rewindStart = deferred<void>();
    nativeCommands.set("rewind_clip_start", () => rewindStart.promise);
    const controller = new AbortController();
    const first = startRecording({
      ...params,
      source: "full-screen",
      signal: controller.signal,
    });
    const failed = expect(first).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(3_600);
    controller.abort();
    await failed;

    // The Rewind stop command cannot be sent the first time.
    const invoke = mocks.invoke.getMockImplementation();
    if (!invoke) throw new Error("invoke mock has no implementation");
    mocks.invoke.mockImplementation((name, args) => {
      if (name === "rewind_clip_stop_and_upload") {
        throw new Error("IPC unavailable");
      }
      return invoke(name, args);
    });
    rewindStart.resolve();
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(
      startRecording({ ...params, source: "full-screen" }),
    ).rejects.toMatchObject({ name: "PreviousRecordingStillStoppingError" });
    expect(calls("rewind_clip_start")).toHaveLength(1);

    // The next start retries the same stop, which is now sent.
    mocks.invoke.mockImplementation(invoke);
    nativeCommands.delete("rewind_clip_start");
    const next = startRecording({ ...params, source: "full-screen" });
    await vi.advanceTimersByTimeAsync(100);
    expect(calls("rewind_clip_stop_and_upload")).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await next;
    expect(calls("rewind_clip_start")).toHaveLength(2);
    await handle.cancel();
  });

  it("retries an ordinary stop that failed before it was sent at the next start, saves the take, then starts", async () => {
    vi.resetModules();
    const { startRecording } = await import("./recorder");
    const handle = await (async () => {
      const pending = startRecording(params);
      await vi.advanceTimersByTimeAsync(3_600);
      return pending;
    })();

    // The app's stop fails before the native stop command is sent.
    const listen = mocks.listen.getMockImplementation();
    if (!listen) throw new Error("listen mock has no implementation");
    mocks.listen.mockImplementation(async (name, callback) => {
      if (name === "clips:native-recording-finalized") {
        throw new Error("listener registration failed");
      }
      return listen(name, callback);
    });
    await expect(handle.stop()).rejects.toThrow("listener registration failed");
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      0,
    );

    // The next start retries that stop first; it is sent, so the take is
    // saved, and only then does the new recording start.
    mocks.listen.mockImplementation(listen);
    const next = startRecording(params);
    await vi.advanceTimersByTimeAsync(100);
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      1,
    );
    await vi.advanceTimersByTimeAsync(3_600);
    const nextHandle = await next;
    const order = mocks.invoke.mock.calls
      .map(([name]) => name as string)
      .filter(
        (name) =>
          name === "native_fullscreen_recording_stop_and_upload" ||
          name === "native_fullscreen_recording_begin",
      );
    expect(order).toEqual([
      "native_fullscreen_recording_begin",
      "native_fullscreen_recording_stop_and_upload",
      "native_fullscreen_recording_begin",
    ]);
    await nextHandle.cancel();
  });

  it("keeps microphone-off local capture native and skips transcription", async () => {
    const pending = startRecording({
      ...params,
      micOn: false,
      localRecordingMode: "composed",
    });
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    expect(fetchMock).not.toHaveBeenCalled();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(mocks.transcribe).not.toHaveBeenCalled();
    expect(calls("native_fullscreen_recording_begin")[0][1]).toMatchObject({
      includeAudio: false,
      captureSystemAudio: true,
      localOnly: true,
    });
    expect(mocks.emit).toHaveBeenCalledWith("clips:toolbar-enabled", true);
    await handle.cancel();
  });

  it("permits retry after the overall timeout while the original warm invoke remains pending", async () => {
    const warm = deferred<void>();
    nativeCommands.set("native_fullscreen_recording_warm", () => warm.promise);
    const pending = startRecording(params);
    const failed = expect(pending).rejects.toMatchObject({
      name: "TimeoutError",
    });
    await vi.advanceTimersByTimeAsync(90_000);
    await failed;
    await flush();
    expect(mocks.transcribe).not.toHaveBeenCalled();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_cancel").length).toBeGreaterThan(
      0,
    );
    nativeCommands.delete("native_fullscreen_recording_warm");
    const retry = startRecording(params);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await retry;
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(mocks.emit).toHaveBeenCalledWith("clips:toolbar-enabled", true);
    expect(getUserMedia).not.toHaveBeenCalled();
    const cancellationCount = calls(
      "native_fullscreen_recording_cancel",
    ).length;
    warm.resolve();
    await flush();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(calls("native_fullscreen_recording_cancel")).toHaveLength(
      cancellationCount,
    );
    await handle.cancel();
  });
});

describe("Preparing after the countdown", () => {
  function commandOrder(...names: string[]) {
    return mocks.invoke.mock.calls
      .map(([name]) => name as string)
      .filter((name) => names.includes(name));
  }

  it("shows nothing when capture goes live right after the countdown", async () => {
    const pending = startRecording(params);
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    await vi.advanceTimersByTimeAsync(PREPARING_AFTER_COUNTDOWN_DELAY_MS * 2);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(calls("show_preparing")).toHaveLength(0);
    expect(calls("hide_preparing")).toHaveLength(0);
    await handle.cancel();
  });

  it("keeps Preparing up through a slow warm-up after the server recording exists", async () => {
    const warm = deferred<void>();
    nativeCommands.set("native_fullscreen_recording_warm", () => warm.promise);
    const pending = startRecording(params);
    await vi.advanceTimersByTimeAsync(3_600);
    expect(createdRecordingId()).toBeTruthy();
    expect(calls("native_fullscreen_recording_warm")).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(PREPARING_AFTER_COUNTDOWN_DELAY_MS);
    expect(calls("show_preparing")).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(calls("hide_preparing")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);

    warm.resolve();
    const handle = await pending;
    expect(
      commandOrder(
        "show_preparing",
        "native_fullscreen_recording_begin",
        "hide_preparing",
      ),
    ).toEqual([
      "show_preparing",
      "native_fullscreen_recording_begin",
      "hide_preparing",
    ]);
    await handle.cancel();
  });

  it("keeps Preparing up until a slow native begin returns", async () => {
    const begin = deferred<void>();
    nativeCommands.set(
      "native_fullscreen_recording_begin",
      () => begin.promise,
    );
    const pending = startRecording(params);
    await vi.advanceTimersByTimeAsync(
      3_600 + PREPARING_AFTER_COUNTDOWN_DELAY_MS,
    );
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(calls("show_preparing")).toHaveLength(1);
    expect(calls("hide_preparing")).toHaveLength(0);

    begin.resolve();
    const handle = await pending;
    expect(calls("hide_preparing")).toHaveLength(1);
    await handle.cancel();
  });

  it("covers a local-only take's warm-up too", async () => {
    const warm = deferred<void>();
    nativeCommands.set("native_fullscreen_recording_warm", () => warm.promise);
    const pending = startRecording({
      ...params,
      localRecordingMode: "composed",
    });
    await vi.advanceTimersByTimeAsync(
      3_600 + PREPARING_AFTER_COUNTDOWN_DELAY_MS,
    );
    expect(calls("show_preparing")).toHaveLength(1);
    warm.resolve();
    const handle = await pending;
    expect(calls("hide_preparing")).toHaveLength(1);
    await handle.cancel();
  });

  it("hides Preparing when startup is cancelled before native begin", async () => {
    const warm = deferred<void>();
    nativeCommands.set("native_fullscreen_recording_warm", () => warm.promise);
    const controller = new AbortController();
    const pending = startRecording({ ...params, signal: controller.signal });
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });
    await vi.advanceTimersByTimeAsync(
      3_600 + PREPARING_AFTER_COUNTDOWN_DELAY_MS,
    );
    expect(calls("show_preparing")).toHaveLength(1);

    // The warm-up finishes in the same tick as the cancel: the start must
    // stop before begin and still take Preparing down.
    warm.resolve();
    controller.abort();
    await failed;
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("hide_preparing")).toHaveLength(1);
    expect(mocks.emit).not.toHaveBeenCalledWith("clips:toolbar-enabled", true);
  });

  it("keeps the take when Stop lands right after native begin while Preparing is still closing", async () => {
    const warm = deferred<void>();
    const hide = deferred<void>();
    nativeCommands.set("native_fullscreen_recording_warm", () => warm.promise);
    nativeCommands.set("hide_preparing", () => hide.promise);
    const controller = new AbortController();
    const onCaptureStartRequested = vi.fn();
    const pending = startRecording({
      ...params,
      lookbackEnabled: true,
      signal: controller.signal,
      onCaptureStartRequested,
    });
    const settled = pending.then(
      () => "started",
      (err: unknown) => err,
    );
    await vi.advanceTimersByTimeAsync(
      3_600 + PREPARING_AFTER_COUNTDOWN_DELAY_MS,
    );
    expect(calls("show_preparing")).toHaveLength(1);

    warm.resolve();
    await flush();
    const id = createdRecordingId();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(calls("hide_preparing")).toHaveLength(1);
    // Capture is reported live without waiting for the overlay to close.
    expect(onCaptureStartRequested).toHaveBeenCalledWith(id, id);

    // Stop in that window: the take is kept, not discarded as a cancelled start.
    controller.abort();
    await settled;
    hide.resolve();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(getRewindClipOrigin(id)).not.toBeNull();
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).includes(`/api/uploads/${id}/abort`) &&
          String(init?.body ?? "").includes("user_cancelled"),
      ),
    ).toBe(false);
  });

  it("keeps a live native take when Stop lands during the post-begin timeline reset", async () => {
    const reset = deferred<void>();
    const transcript = capture();
    transcript.resetTimeline = vi.fn(() => reset.promise);
    mocks.transcribe.mockResolvedValueOnce(transcript);
    const controller = new AbortController();
    const onCaptureStartRequested = vi.fn();
    const pending = startRecording({
      ...params,
      lookbackEnabled: true,
      signal: controller.signal,
      onCaptureStartRequested,
    });
    const settled = pending.then(
      () => "started",
      (err: unknown) => err,
    );
    await vi.advanceTimersByTimeAsync(3_600);
    const id = createdRecordingId();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    expect(onCaptureStartRequested).toHaveBeenCalledWith(id, id);
    expect(transcript.resetTimeline).toHaveBeenCalledOnce();

    // Stop while startup still awaits the timeline reset after begin.
    controller.abort();
    reset.resolve();
    await settled;
    await vi.advanceTimersByTimeAsync(1_000);
    // The take is stopped and saved, not cancelled.
    expect(calls("native_fullscreen_recording_cancel")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      1,
    );
    expect(getRewindClipOrigin(id)).not.toBeNull();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes(`/api/uploads/${id}/abort`),
      ),
    ).toBe(false);
  });

  it("hides Rewind Preparing once capture is live, without waiting for a slow timeline reset", async () => {
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    const rewindStart = deferred<void>();
    nativeCommands.set("rewind_clip_start", () => rewindStart.promise);
    const reset = deferred<void>();
    const transcript = capture();
    transcript.resetTimeline = vi.fn(() => reset.promise);
    mocks.transcribe.mockResolvedValue(transcript);
    const onCaptureStartRequested = vi.fn();
    const pending = startRecording({
      ...params,
      source: "full-screen",
      onCaptureStartRequested,
    });
    await vi.advanceTimersByTimeAsync(
      3_600 + PREPARING_AFTER_COUNTDOWN_DELAY_MS,
    );
    expect(calls("rewind_clip_start")).toHaveLength(1);
    expect(calls("show_preparing")).toHaveLength(1);

    rewindStart.resolve();
    await flush();
    expect(onCaptureStartRequested).toHaveBeenCalled();
    expect(transcript.resetTimeline).toHaveBeenCalledOnce();
    // Capture is live while the reset is still pending: Preparing is down.
    expect(calls("hide_preparing")).toHaveLength(1);

    reset.resolve();
    const handle = await pending;
    expect(calls("hide_preparing")).toHaveLength(1);
    await handle.cancel();
  });

  it("keeps the take when Stop lands while native begin is still being acknowledged", async () => {
    const begin = deferred<void>();
    nativeCommands.set(
      "native_fullscreen_recording_begin",
      () => begin.promise,
    );
    const controller = new AbortController();
    const onCaptureStartFailed = vi.fn();
    const onCaptureStartAttempted = vi.fn();
    const pending = startRecording({
      ...params,
      lookbackEnabled: true,
      signal: controller.signal,
      onCaptureStartFailed,
      onCaptureStartAttempted,
    });
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });
    await vi.advanceTimersByTimeAsync(3_600);
    const id = createdRecordingId();
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(1);
    // The app hears that capture may be live before the acknowledgement, so
    // its Stop takes the normal stop path instead of cancelling the start.
    expect(onCaptureStartAttempted).toHaveBeenCalledWith(id);

    // Stop before begin is acknowledged: capture may already be live.
    controller.abort();
    await failed;
    expect(calls("native_fullscreen_recording_cancel")).toHaveLength(0);

    begin.resolve();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(calls("native_fullscreen_recording_cancel")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_stop_and_upload")).toHaveLength(
      1,
    );
    expect(onCaptureStartFailed).not.toHaveBeenCalled();
    expect(getRewindClipOrigin(id)).not.toBeNull();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes(`/api/uploads/${id}/abort`),
      ),
    ).toBe(false);
  });

  it("keeps the take when Stop lands while the Rewind start is still being acknowledged", async () => {
    nativeCommands.set("rewind_clip_status", async () => ({
      compatibility: "compatible",
      active: false,
    }));
    const rewindStart = deferred<void>();
    nativeCommands.set("rewind_clip_start", () => rewindStart.promise);
    const controller = new AbortController();
    const onCaptureStartFailed = vi.fn();
    const onCaptureStartAttempted = vi.fn();
    const pending = startRecording({
      ...params,
      source: "full-screen",
      lookbackEnabled: true,
      signal: controller.signal,
      onCaptureStartFailed,
      onCaptureStartAttempted,
    });
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });
    await vi.advanceTimersByTimeAsync(3_600);
    const id = createdRecordingId();
    expect(calls("rewind_clip_start")).toHaveLength(1);
    // The app hears that capture may be live before the acknowledgement, so
    // its Stop takes the normal stop path instead of cancelling the start.
    expect(onCaptureStartAttempted).toHaveBeenCalledWith(id);

    // Stop before the start is acknowledged: Rewind may already be capturing.
    controller.abort();
    await failed;
    expect(calls("rewind_clip_cancel")).toHaveLength(0);
    expect(calls("native_fullscreen_recording_cancel")).toHaveLength(0);

    rewindStart.resolve();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(calls("rewind_clip_cancel")).toHaveLength(0);
    expect(calls("rewind_clip_stop_and_upload")).toHaveLength(1);
    expect(onCaptureStartFailed).not.toHaveBeenCalled();
    expect(getRewindClipOrigin(id)).not.toBeNull();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes(`/api/uploads/${id}/abort`),
      ),
    ).toBe(false);
  });

  it("hides Preparing when the server create fails after it was shown", async () => {
    const create = deferred<Response>();
    fetchMock.mockReturnValueOnce(create.promise);
    const pending = startRecording(params);
    const failed = expect(pending).rejects.toBeTruthy();
    await vi.advanceTimersByTimeAsync(
      3_600 + PREPARING_AFTER_COUNTDOWN_DELAY_MS,
    );
    expect(calls("show_preparing")).toHaveLength(1);
    create.resolve(new Response("unavailable", { status: 503 }));
    await failed;
    expect(calls("native_fullscreen_recording_begin")).toHaveLength(0);
    expect(calls("hide_preparing")).toHaveLength(1);
  });
});

describe("browser recording startup cancellation", () => {
  function useBrowserCameraCapture() {
    const track = {
      kind: "video",
      readyState: "live",
      stop: vi.fn(),
      getSettings: () => ({ width: 1280, height: 720 }),
    } as unknown as MediaStreamTrack;
    getUserMedia.mockImplementation(
      async () => new TestMediaStream([track]) as unknown as MediaStream,
    );
    vi.stubGlobal("navigator", {
      platform: "Linux x86_64",
      mediaDevices: { getUserMedia, enumerateDevices: vi.fn() },
    });
    vi.stubGlobal("MediaStream", TestMediaStream);
    vi.stubGlobal("MediaRecorder", TestMediaRecorder);
    vi.stubGlobal("document", undefined);
    return track;
  }

  async function reachCue(playBeforeCapture: ReturnType<typeof vi.fn>) {
    await vi.advanceTimersByTimeAsync(3_600);
    await flush();
    expect(playBeforeCapture).toHaveBeenCalledOnce();
  }

  it("remembers a hosted camera recording as an earlier-screen-time origin", async () => {
    useBrowserCameraCapture();
    const pending = startRecording({
      ...params,
      mode: "camera",
      cameraOn: true,
      micOn: false,
      systemAudioOn: true,
      lookbackEnabled: true,
    });
    await vi.advanceTimersByTimeAsync(3_600);
    const handle = await pending;
    const recordingId = createdRecordingId();

    expect(getRewindClipOrigin(recordingId)).toMatchObject({
      recordingId,
      includeMicrophone: false,
      includeSystemAudio: false,
    });

    await handle.cancel();
  });

  it("does not start local export after cancellation during the cue", async () => {
    useBrowserCameraCapture();
    const cue = deferred<void>();
    const controller = new AbortController();
    const audioCue = {
      playBeforeCapture: vi.fn(async () => cue.promise),
      cleanup: vi.fn(),
    };
    const pending = startRecording(
      {
        ...params,
        mode: "camera",
        cameraOn: true,
        micOn: false,
        systemAudioOn: false,
        localRecordingMode: "composed",
        signal: controller.signal,
      },
      audioCue,
    );

    await reachCue(audioCue.playBeforeCapture);
    await mocks.emit("clips:recorder-cancel");
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    cue.resolve();
    await flush();

    expect(localExports).toHaveLength(1);
    expect(localExports[0].start).not.toHaveBeenCalled();
    expect(localExports[0].cancel).toHaveBeenCalledOnce();
    expect(audioCue.cleanup).toHaveBeenCalled();
  });

  it("keeps a record-first file on a raw cancel and removes it only on a confirmed discard", async () => {
    useBrowserCameraCapture();
    const cue = deferred<void>();
    const audioCue = {
      playBeforeCapture: vi.fn(async () => cue.promise),
      cleanup: vi.fn(),
    };
    const pending = startRecording(
      {
        ...params,
        mode: "camera",
        cameraOn: true,
        micOn: false,
        systemAudioOn: false,
        localRecordingMode: "composed",
      },
      audioCue,
    );

    await reachCue(audioCue.playBeforeCapture);
    cue.resolve();
    await flush();
    await pending;
    expect(localExports[0].start).toHaveBeenCalledOnce();

    await mocks.emit("clips:recorder-cancel");
    await flush();
    expect(localExports[0].cancel).not.toHaveBeenCalled();

    await mocks.emit(RECORDER_DISCARD_EVENT);
    await flush();
    expect(localExports[0].cancel).toHaveBeenCalledOnce();
  });

  it("retains cloud Cancel during the cue and skips MediaRecorder.start", async () => {
    useBrowserCameraCapture();
    const cue = deferred<void>();
    const audioCue = {
      playBeforeCapture: vi.fn(async () => cue.promise),
      cleanup: vi.fn(),
    };
    const pending = startRecording(
      {
        ...params,
        mode: "camera",
        cameraOn: true,
        micOn: false,
        systemAudioOn: false,
      },
      audioCue,
    );
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });

    await reachCue(audioCue.playBeforeCapture);
    const id = createdRecordingId();
    await mocks.emit("clips:recorder-cancel");
    cue.resolve();
    await failed;
    await flush();

    expect(mediaRecorderStart).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`/api/uploads/${id}/abort`),
      expect.objectContaining({
        body: expect.stringContaining('"failureCode":"user_cancelled"'),
      }),
    );
    expect(audioCue.cleanup).toHaveBeenCalled();
  });

  it("names its recording before the request that creates it", async () => {
    const createResponse = deferred<Response>();
    fetchMock.mockReturnValueOnce(createResponse.promise);
    const controller = new AbortController();
    const onRecordingIdChosen = vi.fn(() => {
      expect(fetchMock).not.toHaveBeenCalled();
    });
    const pending = startRecording({
      ...params,
      onRecordingIdChosen,
      signal: controller.signal,
    });

    await flush();
    expect(onRecordingIdChosen).toHaveBeenCalledExactlyOnceWith(
      createdRecordingId(),
    );
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("aborts a created row when cancelled before the create response arrives", async () => {
    useBrowserCameraCapture();
    const createResponse = deferred<Response>();
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/create-recording")) return createResponse.promise;
      return new Response("{}", { status: 200 });
    });
    const controller = new AbortController();
    const pending = startRecording({
      ...params,
      mode: "camera",
      cameraOn: true,
      micOn: false,
      systemAudioOn: false,
      signal: controller.signal,
    });
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });

    await flush();
    const id = createdRecordingId();
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      id,
    });
    controller.abort();
    await failed;
    await flush();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`/api/uploads/${id}/abort`),
      expect.objectContaining({
        body: expect.stringContaining('"failureCode":"user_cancelled"'),
      }),
    );
    expect(mediaRecorderStart).not.toHaveBeenCalled();

    createResponse.resolve(
      new Response(
        JSON.stringify({ result: { id, uploadMode: "streaming" } }),
        { status: 200 },
      ),
    );
    await flush();
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).includes(`/api/uploads/${id}/abort`),
      ),
    ).toHaveLength(2);
  });

  it("trashes a bounded take's recording created after its start was cancelled", async () => {
    const createResponse = deferred<Response>();
    fetchMock.mockReturnValueOnce(createResponse.promise);
    const controller = new AbortController();
    const pending = startRecording({
      ...params,
      maxDurationMs: 30_000,
      signal: controller.signal,
    });

    await flush();
    const id = createdRecordingId();
    expect(fetchMock.mock.calls[0][1]?.signal).toBeUndefined();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });

    createResponse.resolve(
      new Response(
        JSON.stringify({ result: { id, uploadMode: "streaming" } }),
        { status: 200 },
      ),
    );
    await flush();
    const trashed = fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith("/trash-recording"),
    );
    expect(trashed).toHaveLength(1);
    expect(JSON.parse(String(trashed[0][1]?.body))).toEqual({ id });
  });

  it("retries abort when create fails after cancellation", async () => {
    useBrowserCameraCapture();
    const createResponse = deferred<Response>();
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/create-recording")) return createResponse.promise;
      return new Response("{}", { status: 200 });
    });
    const controller = new AbortController();
    const pending = startRecording({
      ...params,
      mode: "camera",
      cameraOn: true,
      micOn: false,
      systemAudioOn: false,
      signal: controller.signal,
    });
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });

    await flush();
    const id = createdRecordingId();
    controller.abort();
    await failed;
    await flush();

    createResponse.reject(new TypeError("connection closed after create"));
    await flush();

    const abortCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes(`/api/uploads/${id}/abort`),
    );
    expect(abortCalls).toHaveLength(2);
    expect(
      abortCalls.every(([, options]) =>
        String(options?.body).includes('"failureCode":"user_cancelled"'),
      ),
    ).toBe(true);
  });

  it("cancels startup when Stop arrives during the countdown", async () => {
    useBrowserCameraCapture();
    const playBeforeCapture = vi.fn(async () => {});
    const pending = startRecording(
      {
        ...params,
        mode: "camera",
        cameraOn: true,
        micOn: false,
        systemAudioOn: false,
      },
      { playBeforeCapture, cleanup: vi.fn() },
    );
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });

    await flush();
    expect(calls("show_countdown")).toHaveLength(1);
    const id = createdRecordingId();
    await mocks.emit("clips:recorder-stop");
    await failed;

    expect(playBeforeCapture).not.toHaveBeenCalled();
    expect(mediaRecorderStart).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`/api/uploads/${id}/abort`),
      expect.objectContaining({
        body: expect.stringContaining('"failureCode":"user_cancelled"'),
      }),
    );
  });

  it("cancels a live upload only on a confirmed discard during transcription startup", async () => {
    useBrowserCameraCapture();
    const cue = deferred<void>();
    const transcription = deferred<TranscriptionCapture>();
    const transcript = capture();
    const audioCue = {
      playBeforeCapture: vi.fn(async () => cue.promise),
      cleanup: vi.fn(),
    };
    mocks.transcribe.mockReturnValueOnce(transcription.promise);
    const pending = startRecording(
      {
        ...params,
        mode: "camera",
        cameraOn: true,
        systemAudioOn: false,
      },
      audioCue,
    );
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });

    await reachCue(audioCue.playBeforeCapture);
    cue.resolve();
    await flush();
    expect(mediaRecorderStart).toHaveBeenCalledOnce();
    expect(mocks.transcribe).toHaveBeenCalledOnce();
    const id = createdRecordingId();

    // A raw cancel (the global shortcut) only asks for confirmation once
    // capture has started; it must not delete anything.
    await mocks.emit("clips:recorder-cancel");
    await flush();
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining(`/api/uploads/${id}/abort`),
      expect.anything(),
    );

    await mocks.emit(RECORDER_DISCARD_EVENT);
    await flush();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(`/api/uploads/${id}/abort`),
      expect.objectContaining({
        body: expect.stringContaining('"failureCode":"user_cancelled"'),
      }),
    );

    transcription.resolve(transcript);
    await failed;
    await flush();
    expect(transcript.cancel).toHaveBeenCalledOnce();
    expect(audioCue.cleanup).toHaveBeenCalled();
  });

  it("returns the stopped handle when Stop arrives during transcription startup", async () => {
    useBrowserCameraCapture();
    installRecordingBackupStore();
    emitStopChunk = true;
    const cue = deferred<void>();
    const transcription = deferred<TranscriptionCapture>();
    const transcript = capture();
    const audioCue = {
      playBeforeCapture: vi.fn(async () => cue.promise),
      cleanup: vi.fn(),
    };
    mocks.transcribe.mockReturnValueOnce(transcription.promise);
    const pending = startRecording(
      {
        ...params,
        mode: "camera",
        cameraOn: true,
        systemAudioOn: false,
      },
      audioCue,
    );

    await reachCue(audioCue.playBeforeCapture);
    cue.resolve();
    await flush();
    expect(mediaRecorderStart).toHaveBeenCalledOnce();
    expect(mocks.transcribe).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(100);

    await mocks.emit("clips:recorder-stop");
    transcription.resolve(transcript);
    const handle = await pending;
    const id = createdRecordingId();
    await expect(handle.stop()).resolves.toMatchObject({
      recordingId: id,
      viewUrl: `/r/${id}`,
    });
    expect(transcript.cancel).toHaveBeenCalledOnce();
    expect(
      fetchMock.mock.calls.some(([url, init]) => {
        if (
          !String(url).includes("/api/uploads/") ||
          !String(url).includes("/chunk?")
        ) {
          return false;
        }
        const requestUrl = new URL(String(url));
        return (
          requestUrl.searchParams.get("isFinal") === "1" &&
          init?.method === "POST"
        );
      }),
    ).toBe(true);
    expect(
      fetchMock.mock.calls.some(
        ([url]) =>
          String(url).includes("/api/uploads/") &&
          String(url).endsWith("/abort"),
      ),
    ).toBe(false);
  });

  it("keeps the take when startup is abandoned after capture began", async () => {
    useBrowserCameraCapture();
    installRecordingBackupStore();
    emitStopChunk = true;
    const cue = deferred<void>();
    const transcription = deferred<TranscriptionCapture>();
    const audioCue = {
      playBeforeCapture: vi.fn(async () => cue.promise),
      cleanup: vi.fn(),
    };
    mocks.transcribe.mockReturnValueOnce(transcription.promise);
    const controller = new AbortController();
    const onCaptureStartRequested = vi.fn();
    const onCaptureStartFailed = vi.fn();
    const pending = startRecording(
      {
        ...params,
        mode: "camera",
        cameraOn: true,
        systemAudioOn: false,
        lookbackEnabled: true,
        signal: controller.signal,
        onCaptureStartRequested,
        onCaptureStartFailed,
      },
      audioCue,
    );
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });

    await reachCue(audioCue.playBeforeCapture);
    cue.resolve();
    await flush();
    expect(mediaRecorderStart).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(100);
    const id = createdRecordingId();
    expect(onCaptureStartRequested).toHaveBeenCalledWith(id);

    // A start abandoned this late (a timeout, a closed window) must not
    // discard what was already recorded.
    controller.abort();
    await failed;
    expect(getRewindClipOrigin(id)).not.toBeNull();
    transcription.resolve(capture());
    await vi.advanceTimersByTimeAsync(1_000);
    await flush();
    expect(onCaptureStartFailed).not.toHaveBeenCalled();

    const uploads = fetchMock.mock.calls.map(([url, init]) => ({
      url: String(url),
      body: String(init?.body ?? ""),
    }));
    expect(
      uploads.some(
        ({ url }) =>
          url.includes(`/api/uploads/${id}/chunk?`) &&
          new URL(url).searchParams.get("isFinal") === "1",
      ),
    ).toBe(true);
    expect(
      uploads.some(
        ({ url, body }) =>
          url.includes(`/api/uploads/${id}/abort`) &&
          body.includes("user_cancelled"),
      ),
    ).toBe(false);
    expect(getRewindClipOrigin(id)).not.toBeNull();
  });

  it("clears earlier screen time when cleanup of a late-start take fails", async () => {
    useBrowserCameraCapture();
    installRecordingBackupStore();
    emitStopChunk = true;
    const cue = deferred<void>();
    const transcription = deferred<TranscriptionCapture>();
    const audioCue = {
      playBeforeCapture: vi.fn(async () => cue.promise),
      cleanup: vi.fn(),
    };
    mocks.transcribe.mockReturnValueOnce(transcription.promise);
    rejectMediaRecorderStop = true;
    const controller = new AbortController();
    const onCaptureStartFailed = vi.fn((recordingId: string) => {
      expect(getRewindClipOrigin(recordingId)).not.toBeNull();
    });
    const pending = startRecording(
      {
        ...params,
        mode: "camera",
        cameraOn: true,
        systemAudioOn: false,
        lookbackEnabled: true,
        signal: controller.signal,
        onCaptureStartFailed,
      },
      audioCue,
    );
    const failed = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });

    await reachCue(audioCue.playBeforeCapture);
    cue.resolve();
    await flush();
    expect(mediaRecorderStart).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(100);
    const id = createdRecordingId();
    expect(getRewindClipOrigin(id)).not.toBeNull();

    controller.abort();
    await failed;
    transcription.resolve(capture());
    await vi.advanceTimersByTimeAsync(15_000);
    await flush();

    expect(onCaptureStartFailed).toHaveBeenCalledExactlyOnceWith(id);
    expect(getRewindClipOrigin(id)).toBeNull();
  });
});
