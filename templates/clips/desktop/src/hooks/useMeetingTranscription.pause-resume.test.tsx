// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listeners: new Map<string, Set<(event: { payload?: unknown }) => void>>(),
  finalListeners: new Set<
    (event: {
      text: string;
      source: "mic" | "system";
      segments: Array<{ startMs: number; endMs: number; text: string }>;
      runId?: number;
    }) => void
  >(),
  invoke: vi.fn(),
  emit: vi.fn(),
  startTranscriptionEngine: vi.fn(),
  stopTranscriptionEngine: vi.fn(),
  restartTranscriptionEngine: vi.fn(),
  getMeeting: vi.fn(),
  legacyMeeting: vi.fn(),
  captureStopRevision: 0,
  initialActualEnd: null as string | null,
  pendingStart: null as Promise<unknown> | null,
  actions: [] as Array<{ name: string; body: Record<string, unknown> }>,
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("@tauri-apps/api/event", () => ({
  emit: mocks.emit,
  listen: async (
    name: string,
    handler: (event: { payload?: unknown }) => void,
  ) => {
    const handlers = mocks.listeners.get(name) ?? new Set();
    handlers.add(handler);
    mocks.listeners.set(name, handlers);
    return () => handlers.delete(handler);
  },
}));
vi.mock("@tauri-apps/plugin-shell", () => ({ open: vi.fn() }));
vi.mock("../lib/silence-events", () => ({
  subscribeAutoStop: async () => () => {},
}));
vi.mock("../lib/transcription-engine", async () => {
  const actual = await vi.importActual<
    typeof import("../lib/transcription-engine")
  >("../lib/transcription-engine");
  return {
    ...actual,
    onFinalTranscript: async (listener: (event: unknown) => void) => {
      mocks.finalListeners.add(listener as never);
      return () => mocks.finalListeners.delete(listener as never);
    },
    startTranscriptionEngine: mocks.startTranscriptionEngine,
    stopTranscriptionEngine: mocks.stopTranscriptionEngine,
    restartTranscriptionEngine: mocks.restartTranscriptionEngine,
  };
});

import { ClipsActionError } from "../lib/clips-action";
import { useMeetingTranscription } from "./useMeetingTranscription";

function Harness({ localModel = null }: { localModel?: "parakeet" | null }) {
  useMeetingTranscription({
    callClipsAction: async <T,>(
      name: string,
      body: Record<string, unknown>,
    ) => {
      mocks.actions.push({ name, body });
      if (name === "start-meeting-recording") {
        if (mocks.pendingStart) return (await mocks.pendingStart) as T;
        return {
          meetingId: "meeting-1",
          recording: { id: "recording-1" },
          captureStopRevision: mocks.captureStopRevision,
          actualEnd: mocks.initialActualEnd,
        } as T;
      }
      if (name === "get-meeting-capture-state") {
        return (await mocks.getMeeting()) as T;
      }
      if (name === "get-meeting") return (await mocks.legacyMeeting()) as T;
      if (name === "stop-meeting-recording") {
        return { actualEnd: "2026-10-17T03:00:00.000Z" } as T;
      }
      return undefined as T;
    },
    serverUrl: "https://clips.test",
    selectedMicId: null,
    selectedMicLabel: null,
    enabled: true,
    localModel,
  });
  return null;
}

async function settle() {
  for (let index = 0; index < 30; index++) await Promise.resolve();
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

async function dispatch(name: string, payload: unknown = {}) {
  await act(async () => {
    for (const handler of mocks.listeners.get(name) ?? []) {
      handler({ payload });
    }
    await settle();
  });
}

function emitFinal(
  runId: number,
  text: string,
  source: "mic" | "system" = "mic",
) {
  for (const listener of mocks.finalListeners) {
    listener({
      runId,
      text,
      source,
      segments: [{ startMs: 0, endMs: 100, text }],
    });
  }
}

function savedTranscripts() {
  return mocks.actions
    .filter((action) => action.name === "save-browser-transcript")
    .map((action) => action.body);
}

function startedRunId(): number {
  return (
    mocks.startTranscriptionEngine.mock.lastCall?.[0] as { runId: number }
  ).runId;
}

function resumedRunId(): number {
  return mocks.restartTranscriptionEngine.mock.lastCall?.[4] as number;
}

describe("meeting transcription pause and resume", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.listeners.clear();
    mocks.finalListeners.clear();
    mocks.actions.length = 0;
    mocks.invoke.mockReset().mockResolvedValue(undefined);
    mocks.emit.mockReset().mockResolvedValue(undefined);
    mocks.startTranscriptionEngine.mockReset().mockResolvedValue("whisper");
    mocks.stopTranscriptionEngine
      .mockReset()
      .mockResolvedValue({ failure: null });
    mocks.restartTranscriptionEngine.mockReset().mockResolvedValue(undefined);
    mocks.getMeeting
      .mockReset()
      .mockResolvedValue({ meeting: {}, transcript: null });
    mocks.legacyMeeting
      .mockReset()
      .mockResolvedValue({ meeting: { actualEnd: null } });
    mocks.captureStopRevision = 0;
    mocks.initialActualEnd = null;
    mocks.pendingStart = null;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("marks audio recovered from Rewind, and only that audio", async () => {
    vi.setSystemTime(new Date("2026-10-21T16:05:00.000Z"));
    mocks.invoke.mockImplementation(async (command: string) => {
      if (command === "rewind_meeting_history_status") {
        return { available: true };
      }
      if (command === "rewind_meeting_history_prepare") {
        return {
          token: "history-1",
          scheduledStart: "2026-10-21T16:00:00.000Z",
          capturedUntil: "2026-10-21T16:05:00.000Z",
        };
      }
      if (command === "rewind_meeting_history_collect") {
        return {
          segments: [
            {
              startMs: 0,
              endMs: 60_000,
              text: "before you started",
              source: "system",
            },
          ],
        };
      }
      return undefined;
    });
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", {
      meetingId: "meeting-1",
      reason: "user",
      scheduledStart: "2026-10-21T16:00:00.000Z",
    });
    expect(mocks.invoke).toHaveBeenCalledWith(
      "meeting_audio_begin",
      expect.anything(),
    );
    const runId = mocks.startTranscriptionEngine.mock.calls[0]?.[0]
      .runId as number;
    await act(async () => {
      emitFinal(runId, "the meeting itself");
      await vi.advanceTimersByTimeAsync(1_500);
      await settle();
    });

    const saved = mocks.actions.filter(
      (action) => action.name === "save-browser-transcript",
    );
    const segments = saved[saved.length - 1]?.body.segments as Array<{
      text: string;
      recovered?: true;
    }>;
    expect(
      segments.map((segment) => [segment.text, segment.recovered]),
    ).toEqual([
      ["before you started", true],
      ["the meeting itself", undefined],
    ]);
  });

  it("keeps the mark on earlier audio a restarted session reloads", async () => {
    mocks.legacyMeeting.mockResolvedValue({
      meeting: { actualEnd: null },
      transcript: {
        segmentsJson: JSON.stringify([
          {
            startMs: 0,
            endMs: 60_000,
            text: "before you started",
            source: "system",
            recovered: true,
          },
          {
            startMs: 60_000,
            endMs: 61_000,
            text: "first session",
            source: "mic",
          },
        ]),
      },
    });
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    const runId = mocks.startTranscriptionEngine.mock.calls[0]?.[0]
      .runId as number;
    await act(async () => {
      emitFinal(runId, "second session");
      await vi.advanceTimersByTimeAsync(1_500);
      await settle();
    });

    const saved = mocks.actions.filter(
      (action) => action.name === "save-browser-transcript",
    );
    const segments = saved[saved.length - 1]?.body.segments as Array<{
      text: string;
      recovered?: true;
    }>;
    expect(
      segments.map((segment) => [segment.text, segment.recovered]),
    ).toEqual([
      ["before you started", true],
      ["first session", undefined],
      ["second session", undefined],
    ]);
  });

  describe("restarting notes Rewind can also recover", () => {
    const savedMeeting = {
      meeting: { actualEnd: "2026-10-21T16:20:00.000Z" },
      transcript: {
        segmentsJson: JSON.stringify([
          { startMs: 0, endMs: 1_000, text: "first session", source: "mic" },
        ]),
      },
    };

    beforeEach(() => {
      mocks.invoke.mockImplementation(async (command: string) => {
        if (command === "rewind_meeting_history_status") {
          return { available: true };
        }
        if (command === "rewind_meeting_history_prepare") {
          return {
            token: "history-1",
            scheduledStart: "2026-10-21T16:00:00.000Z",
            capturedUntil: "2026-10-21T16:25:00.000Z",
          };
        }
        if (command === "rewind_meeting_history_collect") {
          return {
            segments: [
              {
                startMs: 0,
                endMs: 1_000,
                text: "first session again",
                source: "mic",
              },
            ],
          };
        }
        return undefined;
      });
    });

    async function restartAndSpeak(beforeSpeaking?: () => Promise<void>) {
      await act(async () => {
        root.render(createElement(Harness));
        await settle();
      });
      await dispatch("meetings:start-transcription", {
        meetingId: "meeting-1",
        reason: "user",
        scheduledStart: "2026-10-21T16:00:00.000Z",
      });
      await beforeSpeaking?.();
      const runId = mocks.startTranscriptionEngine.mock.calls[0]?.[0]
        .runId as number;
      await act(async () => {
        emitFinal(runId, "second session");
        await vi.advanceTimersByTimeAsync(1_500);
        await settle();
      });
      const saved = mocks.actions.filter(
        (action) => action.name === "save-browser-transcript",
      );
      const segments = saved[saved.length - 1]?.body.segments as Array<{
        text: string;
        recovered?: true;
      }>;
      return segments.map((segment) => [segment.text, segment.recovered]);
    }

    it("skips Rewind when the saved lines load first", async () => {
      const engine = deferred<string>();
      mocks.startTranscriptionEngine.mockReturnValue(engine.promise);
      mocks.legacyMeeting.mockResolvedValue(savedMeeting);

      const segments = await restartAndSpeak(async () => {
        await act(async () => {
          engine.resolve("whisper");
          await settle();
        });
      });

      expect(segments).toEqual([
        ["first session", undefined],
        ["second session", undefined],
      ]);
      expect(mocks.invoke).toHaveBeenCalledWith(
        "rewind_meeting_history_cancel",
        { token: "history-1" },
      );
      expect(mocks.invoke).not.toHaveBeenCalledWith(
        "rewind_meeting_history_collect",
        expect.anything(),
      );
    });

    it("drops Rewind's lines that finish after the saved lines load", async () => {
      const meeting = deferred<unknown>();
      mocks.legacyMeeting.mockReturnValue(meeting.promise);
      const collected = deferred<unknown>();
      const answer = mocks.invoke.getMockImplementation();
      mocks.invoke.mockImplementation(async (command: string, args) =>
        command === "rewind_meeting_history_collect"
          ? collected.promise
          : answer?.(command, args),
      );

      const segments = await restartAndSpeak(async () => {
        await act(async () => {
          meeting.resolve(savedMeeting);
          await settle();
          collected.resolve({
            segments: [
              {
                startMs: 0,
                endMs: 1_000,
                text: "first session again",
                source: "mic",
              },
            ],
          });
          await settle();
        });
      });

      expect(mocks.invoke).toHaveBeenCalledWith(
        "rewind_meeting_history_collect",
        { token: "history-1" },
      );
      expect(segments).toEqual([
        ["first session", undefined],
        ["second session", undefined],
      ]);
    });

    it("doesn't warn when Rewind fails after the saved lines load", async () => {
      const meeting = deferred<unknown>();
      mocks.legacyMeeting.mockReturnValue(meeting.promise);
      const collected = deferred<unknown>();
      const answer = mocks.invoke.getMockImplementation();
      mocks.invoke.mockImplementation(async (command: string, args) =>
        command === "rewind_meeting_history_collect"
          ? collected.promise
          : answer?.(command, args),
      );

      const segments = await restartAndSpeak(async () => {
        await act(async () => {
          meeting.resolve(savedMeeting);
          await settle();
          collected.reject(new Error("Rewind's index wasn't ready."));
          await settle();
        });
      });

      expect(segments).toEqual([
        ["first session", undefined],
        ["second session", undefined],
      ]);
      expect(mocks.emit).not.toHaveBeenCalledWith(
        "meetings:history-error",
        expect.anything(),
      );
    });

    it("drops Rewind's lines when the saved lines load after them", async () => {
      const meeting = deferred<unknown>();
      mocks.legacyMeeting.mockReturnValue(meeting.promise);

      const segments = await restartAndSpeak();
      expect(segments).toEqual([
        ["first session again", true],
        ["second session", undefined],
      ]);

      const latestSave = () => {
        const saved = mocks.actions.filter(
          (action) => action.name === "save-browser-transcript",
        );
        const latest = saved[saved.length - 1]?.body.segments as Array<{
          text: string;
          recovered?: true;
        }>;
        return latest.map((segment) => [segment.text, segment.recovered]);
      };
      await act(async () => {
        meeting.resolve(savedMeeting);
        await settle();
        await vi.advanceTimersByTimeAsync(1_500);
        await settle();
      });
      expect(latestSave()).toEqual([
        ["first session", undefined],
        ["second session", undefined],
      ]);

      const runId = mocks.startTranscriptionEngine.mock.calls[0]?.[0]
        .runId as number;
      await act(async () => {
        emitFinal(runId, "third line");
        await vi.advanceTimersByTimeAsync(1_500);
        await settle();
      });
      expect(latestSave()).toEqual([
        ["first session", undefined],
        ["second session", undefined],
        ["third line", undefined],
      ]);
    });
  });

  it("releases the native engine within five seconds of a persisted web end", async () => {
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    const runId = mocks.startTranscriptionEngine.mock.calls[0][0]
      .runId as number;
    mocks.getMeeting.mockResolvedValue({
      meeting: { actualEnd: "2026-10-21T16:00:00.000Z" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_999);
      await settle();
    });
    expect(mocks.stopTranscriptionEngine).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
      await settle();
    });
    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledWith(
      "whisper",
      runId,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_500);
      await settle();
    });
    expect(mocks.emit).toHaveBeenCalledWith("meetings:transcription-stopped", {
      meetingId: "meeting-1",
      reason: "server-ended",
    });
  });

  it("keeps restarted notes running until a newer stop, even with the same actualEnd", async () => {
    const start = deferred<unknown>();
    mocks.pendingStart = start.promise;
    mocks.captureStopRevision = 7;
    const actualEnd = "2026-10-20T16:00:00Z";
    mocks.initialActualEnd = actualEnd;
    mocks.getMeeting.mockResolvedValue({
      meeting: { actualEnd, captureStopRevision: 7 },
    });
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await vi.advanceTimersByTimeAsync(5_000);
      await settle();
    });
    expect(mocks.stopTranscriptionEngine).not.toHaveBeenCalled();
    await act(async () => {
      start.resolve({
        meetingId: "meeting-1",
        recording: { id: "recording-1" },
        captureStopRevision: 7,
        actualEnd,
      });
      await settle();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
      await settle();
    });
    expect(mocks.stopTranscriptionEngine).not.toHaveBeenCalled();
    mocks.getMeeting.mockResolvedValue({
      meeting: { actualEnd, captureStopRevision: 8 },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
      await settle();
    });
    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledExactlyOnceWith(
      "whisper",
      mocks.startTranscriptionEngine.mock.calls[0][0].runId,
    );
  });

  it("stops on a newly persisted server closure without a revision increment", async () => {
    mocks.getMeeting.mockResolvedValue({
      meeting: { actualEnd: null, captureStopRevision: 0 },
    });
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    mocks.getMeeting.mockResolvedValue({
      meeting: { actualEnd: "2026-10-21T16:00:00Z", captureStopRevision: 0 },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
      await settle();
    });
    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledExactlyOnceWith(
      "whisper",
      mocks.startTranscriptionEngine.mock.calls[0][0].runId,
    );
  });

  it("checks again when the desktop regains focus", async () => {
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    mocks.getMeeting.mockResolvedValue({
      meeting: { actualEnd: "2026-10-21T16:00:00Z" },
    });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await settle();
    });
    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledWith(
      "whisper",
      mocks.startTranscriptionEngine.mock.calls[0][0].runId,
    );
  });

  it.each([
    new ClipsActionError("Not Found", 404),
    new ClipsActionError("Unknown action", 400, "unknown_action"),
  ])(
    "uses legacy end detection every thirty seconds when the action is missing: %s",
    async (failure) => {
      const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        mocks.getMeeting.mockRejectedValue(failure);
        await act(async () => {
          root.render(createElement(Harness));
          await settle();
        });
        await dispatch("meetings:start-transcription", {
          meetingId: "meeting-1",
        });
        const initialReads = mocks.legacyMeeting.mock.calls.length;
        mocks.legacyMeeting.mockResolvedValue({
          meeting: { actualEnd: "2026-10-22T12:00:00Z" },
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(29_999);
          await settle();
        });
        expect(mocks.legacyMeeting).toHaveBeenCalledTimes(initialReads);
        expect(mocks.stopTranscriptionEngine).not.toHaveBeenCalled();
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1);
          await settle();
        });
        expect(mocks.legacyMeeting).toHaveBeenCalledTimes(initialReads + 1);
        expect(mocks.stopTranscriptionEngine).toHaveBeenCalledTimes(1);
      } finally {
        warning.mockRestore();
      }
    },
  );

  it("preserves legacy reopened-note end semantics without stopping on an unavailable row", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      mocks.initialActualEnd = "2026-10-21T12:00:00Z";
      mocks.getMeeting.mockRejectedValue(
        new Error("Unknown action get-meeting-capture-state"),
      );
      await act(async () => {
        root.render(createElement(Harness));
        await settle();
      });
      await dispatch("meetings:start-transcription", {
        meetingId: "meeting-1",
      });
      mocks.legacyMeeting.mockResolvedValue({
        meeting: null,
        reason: "unavailable",
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
        await settle();
      });
      expect(mocks.stopTranscriptionEngine).not.toHaveBeenCalled();
      mocks.legacyMeeting.mockResolvedValue({
        meeting: { actualEnd: mocks.initialActualEnd },
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
        await settle();
      });
      expect(mocks.stopTranscriptionEngine).toHaveBeenCalledTimes(1);
    } finally {
      warning.mockRestore();
    }
  });

  it("probes capture-state again for a new session after a legacy session", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      mocks.getMeeting.mockRejectedValue(
        new ClipsActionError("Not found", 404),
      );
      await act(async () => {
        root.render(createElement(Harness));
        await settle();
      });
      await dispatch("meetings:start-transcription", {
        meetingId: "meeting-1",
      });
      mocks.legacyMeeting.mockResolvedValue({
        meeting: { actualEnd: "2026-10-22T12:00:00Z" },
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
        await settle();
      });
      expect(mocks.stopTranscriptionEngine).toHaveBeenCalledTimes(1);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(3_000);
        await settle();
      });
      const checks = mocks.getMeeting.mock.calls.length;
      mocks.captureStopRevision = 7;
      mocks.initialActualEnd = "2026-10-22T12:00:00Z";
      mocks.getMeeting.mockResolvedValue({
        meeting: { actualEnd: mocks.initialActualEnd, captureStopRevision: 7 },
      });
      await dispatch("meetings:start-transcription", {
        meetingId: "meeting-1",
      });
      await act(async () => {
        window.dispatchEvent(new Event("focus"));
        await settle();
      });
      expect(mocks.getMeeting.mock.calls.length).toBeGreaterThan(checks);
      expect(mocks.stopTranscriptionEngine).toHaveBeenCalledTimes(1);
      mocks.getMeeting.mockResolvedValue({
        meeting: { actualEnd: mocks.initialActualEnd, captureStopRevision: 8 },
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
        await settle();
      });
      expect(mocks.stopTranscriptionEngine).toHaveBeenCalledTimes(2);
    } finally {
      warning.mockRestore();
    }
  });

  it("uses the new path without legacy polling when the action responds", async () => {
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    const initialReads = mocks.legacyMeeting.mock.calls.length;
    const initialChecks = mocks.getMeeting.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
      await settle();
    });
    expect(mocks.getMeeting.mock.calls.length).toBeGreaterThan(initialChecks);
    expect(mocks.legacyMeeting).toHaveBeenCalledTimes(initialReads);
  });

  it.each([
    new ClipsActionError("Service unavailable", 503),
    new ClipsActionError("Meeting not found", 404, "meeting_not_found"),
  ])(
    "retries the new path after a recoverable failure without downgrading: %s",
    async (failure) => {
      const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        await act(async () => {
          root.render(createElement(Harness));
          await settle();
        });
        await dispatch("meetings:start-transcription", {
          meetingId: "meeting-1",
        });
        const initialReads = mocks.legacyMeeting.mock.calls.length;
        mocks.getMeeting.mockRejectedValueOnce(failure);
        await act(async () => {
          await vi.advanceTimersByTimeAsync(5_000);
          await settle();
        });
        mocks.getMeeting.mockResolvedValue({
          meeting: {
            actualEnd: "2026-10-22T12:00:00Z",
            captureStopRevision: 1,
          },
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(5_000);
          await settle();
        });
        expect(mocks.stopTranscriptionEngine).toHaveBeenCalledTimes(1);
        expect(mocks.legacyMeeting).toHaveBeenCalledTimes(initialReads);
      } finally {
        warning.mockRestore();
      }
    },
  );

  it("logs unavailable capture state and retries without treating it as a meeting end", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await act(async () => {
        root.render(createElement(Harness));
        await settle();
      });
      await dispatch("meetings:start-transcription", {
        meetingId: "meeting-1",
      });
      mocks.getMeeting.mockResolvedValue({
        meeting: null,
        reason: "unavailable",
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
        await settle();
      });
      expect(warning).toHaveBeenCalledWith(
        "[clips-popover] meeting end check failed:",
        expect.objectContaining({
          message: "Meeting capture state is unavailable.",
        }),
      );
      expect(mocks.stopTranscriptionEngine).not.toHaveBeenCalled();
      mocks.getMeeting.mockResolvedValue({
        meeting: { actualEnd: "2026-10-21T17:00:00Z", captureStopRevision: 1 },
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5_000);
        await settle();
      });
      expect(mocks.stopTranscriptionEngine).toHaveBeenCalledExactlyOnceWith(
        "whisper",
        mocks.startTranscriptionEngine.mock.calls[0][0].runId,
      );
    } finally {
      warning.mockRestore();
    }
  });

  it("does not overlap slow checks and retries after a timeout", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const slowRead = deferred<unknown>();
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    const before = mocks.getMeeting.mock.calls.length;
    mocks.getMeeting.mockReturnValueOnce(slowRead.promise);
    mocks.getMeeting.mockResolvedValue({
      meeting: { actualEnd: "2026-10-21T16:00:00Z" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
      await settle();
    });
    expect(mocks.getMeeting).toHaveBeenCalledTimes(before + 1);
    expect(mocks.stopTranscriptionEngine).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
      await settle();
    });
    expect(warning).toHaveBeenCalledWith(
      "[clips-popover] meeting end check failed:",
      expect.objectContaining({
        message: "Checking whether the meeting ended timed out.",
      }),
    );
    expect(mocks.getMeeting).toHaveBeenCalledTimes(before + 2);
    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledTimes(1);
    slowRead.resolve({ meeting: { actualEnd: "2026-10-21T16:00:00Z" } });
    await act(async () => {
      await settle();
    });
    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledTimes(1);
    warning.mockRestore();
  });

  it("uploads the same meeting after a pause and a web End", async () => {
    mocks.invoke.mockImplementation(async (command: string) => {
      if (command === "meeting_audio_begin") return true;
      if (command === "meeting_audio_upload") return { uploaded: true };
    });
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    const meetingAudioKey =
      mocks.startTranscriptionEngine.mock.lastCall?.[0]?.meetingAudioKey;
    expect(meetingAudioKey).toEqual(expect.any(String));
    await dispatch("clips:recorder-pause");
    await dispatch("clips:recorder-resume");
    expect(mocks.restartTranscriptionEngine.mock.lastCall?.[7]).toBe(
      meetingAudioKey,
    );
    mocks.getMeeting.mockResolvedValue({
      meeting: { actualEnd: "2026-10-21T16:00:00.000Z" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_500);
      await settle();
    });
    expect(mocks.invoke).toHaveBeenCalledWith("meeting_audio_upload", {
      meetingKey: meetingAudioKey,
      meetingId: "meeting-1",
      recordingId: "recording-1",
    });
  });

  it("asks for Parakeet when the meeting starts and again when it resumes", async () => {
    await act(async () => {
      root.render(createElement(Harness, { localModel: "parakeet" }));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    expect(mocks.startTranscriptionEngine).toHaveBeenCalledWith(
      expect.objectContaining({ localModel: "parakeet" }),
    );

    await dispatch("clips:recorder-pause");
    await dispatch("clips:recorder-resume");
    expect(mocks.restartTranscriptionEngine).toHaveBeenCalledWith(
      "whisper",
      expect.anything(),
      true,
      true,
      expect.any(Number),
      "parakeet",
      false,
      null,
    );
  });

  it("accepts paused-run finals through the settle window after resume", async () => {
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });

    const pausedRunId = mocks.startTranscriptionEngine.mock.calls[0][0]
      .runId as number;
    expect(pausedRunId).toEqual(expect.any(Number));

    await dispatch("clips:recorder-pause");
    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledWith(
      "whisper",
      pausedRunId,
    );

    await act(async () => {
      emitFinal(pausedRunId, "late paused engine final");
      vi.setSystemTime(Date.now() + 1_501);
      emitFinal(pausedRunId, "stale during long pause");
      await settle();
    });

    await dispatch("clips:recorder-resume");
    const resumedRunId = mocks.restartTranscriptionEngine.mock
      .calls[0][4] as number;
    expect(resumedRunId).toEqual(expect.any(Number));
    expect(resumedRunId).not.toBe(pausedRunId);

    await act(async () => {
      emitFinal(pausedRunId, "stale after resume");
      emitFinal(resumedRunId, "after resume");
      await settle();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_500);
      await settle();
    });

    const savedTranscripts = mocks.actions.filter(
      (action) => action.name === "save-browser-transcript",
    );
    expect(savedTranscripts).toHaveLength(1);
    expect(savedTranscripts[0].body.fullText).toBe(
      "Me: late paused engine final\n\nMe: after resume",
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
      emitFinal(pausedRunId, "stale paused engine final");
      await vi.advanceTimersByTimeAsync(1_500);
      await settle();
    });
    expect(
      mocks.actions.filter(
        (action) => action.name === "save-browser-transcript",
      ),
    ).toHaveLength(1);
  });

  it("accepts resumed-run finals while the new engine is starting", async () => {
    const resumeStart = deferred<void>();
    mocks.restartTranscriptionEngine.mockReturnValueOnce(resumeStart.promise);

    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });

    const pausedRunId = mocks.startTranscriptionEngine.mock.calls[0][0]
      .runId as number;
    await dispatch("clips:recorder-pause");
    await dispatch("clips:recorder-resume");

    const resumedRunId = mocks.restartTranscriptionEngine.mock
      .calls[0][4] as number;
    expect(resumedRunId).not.toBe(pausedRunId);
    emitFinal(resumedRunId, "final during resume startup");
    resumeStart.resolve();
    await act(async () => settle());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_500);
      await settle();
    });

    const savedTranscript = mocks.actions.find(
      (action) => action.name === "save-browser-transcript",
    );
    expect(savedTranscript?.body.fullText).toBe(
      "Me: final during resume startup",
    );
  });

  it("pauses the engine selected after startup fallback", async () => {
    const engineStart = deferred<"whisper" | "macos-native">();
    mocks.startTranscriptionEngine.mockReturnValueOnce(engineStart.promise);

    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });

    const runId = mocks.startTranscriptionEngine.mock.calls[0][0]
      .runId as number;
    await dispatch("clips:recorder-pause");
    expect(mocks.stopTranscriptionEngine).not.toHaveBeenCalled();

    await act(async () => {
      engineStart.resolve("macos-native");
      await settle();
    });

    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledWith(
      "macos-native",
      runId,
    );
  });

  it("cancels a pending engine start immediately when stopping", async () => {
    const engineStart = deferred<"whisper" | "macos-native">();
    mocks.startTranscriptionEngine.mockReturnValueOnce(engineStart.promise);

    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });

    const runId = mocks.startTranscriptionEngine.mock.calls[0][0]
      .runId as number;
    await dispatch("clips:pill-stop", { meetingId: "meeting-1" });

    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledWith(
      "whisper",
      runId,
    );
    expect(mocks.stopTranscriptionEngine).toHaveBeenCalledWith(
      "macos-native",
      runId,
    );

    await act(async () => {
      engineStart.reject(new Error("speech-engine-start-superseded"));
      await settle();
      await vi.advanceTimersByTimeAsync(1_500);
      await settle();
    });

    expect(
      mocks.actions.filter(
        (action) =>
          action.name === "stop-meeting-recording" &&
          action.body.reason === "start-failed",
      ),
    ).toHaveLength(0);
    expect(mocks.actions).toContainEqual({
      name: "stop-meeting-recording",
      body: { meetingId: "meeting-1", reason: "manual" },
    });
    expect(mocks.emit).not.toHaveBeenCalledWith(
      "meetings:transcription-error",
      expect.anything(),
    );
  });

  it("keeps the paused-run listener through its settle deadline on stop", async () => {
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });

    const pausedRunId = mocks.startTranscriptionEngine.mock.calls[0][0]
      .runId as number;
    await dispatch("clips:recorder-pause");
    await dispatch("clips:pill-stop", { meetingId: "meeting-1" });
    expect(mocks.finalListeners.size).toBeGreaterThan(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
      emitFinal(pausedRunId, "final before paused-run deadline");
      await settle();
      await vi.advanceTimersByTimeAsync(1_000);
      await settle();
    });

    const savedTranscript = mocks.actions.find(
      (action) => action.name === "save-browser-transcript",
    );
    expect(savedTranscript?.body.fullText).toBe(
      "Me: final before paused-run deadline",
    );
    expect(mocks.finalListeners.size).toBe(0);
  });

  it("keeps the active-run listener through the final stop window", async () => {
    const engineStop = deferred<{ failure: string | null }>();
    mocks.stopTranscriptionEngine.mockReturnValueOnce(engineStop.promise);

    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });

    const runId = mocks.startTranscriptionEngine.mock.calls[0][0]
      .runId as number;
    await dispatch("clips:pill-stop", { meetingId: "meeting-1" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
      engineStop.resolve({ failure: null });
      await settle();
    });
    expect(mocks.finalListeners.size).toBeGreaterThan(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
      emitFinal(runId, "final phrase at stop");
      await settle();
      await vi.advanceTimersByTimeAsync(1_000);
      await settle();
    });

    const savedTranscript = mocks.actions.find(
      (action) => action.name === "save-browser-transcript",
    );
    expect(savedTranscript?.body.fullText).toBe("Me: final phrase at stop");
    expect(mocks.finalListeners.size).toBe(0);
  });

  it.each([
    [
      "a microphone failure",
      "Microphone MacBook Pro Microphone sent only silence.",
    ],
    ["no failure", null],
  ])(
    "saves the system lines with the stopped run's failure when it reports %s",
    async (_label, failure) => {
      mocks.stopTranscriptionEngine.mockResolvedValueOnce({ failure });
      await act(async () => {
        root.render(createElement(Harness));
        await settle();
      });
      await dispatch("meetings:start-transcription", {
        meetingId: "meeting-1",
      });
      await act(async () => {
        emitFinal(startedRunId(), "The launch moves to Thursday.", "system");
        await settle();
      });
      await dispatch("clips:pill-stop", { meetingId: "meeting-1" });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_500);
        await settle();
      });

      expect(savedTranscripts()).toStrictEqual([
        {
          recordingId: "recording-1",
          fullText: "Them: The launch moves to Thursday.",
          segments: [
            {
              startMs: 0,
              endMs: 100,
              text: "The launch moves to Thursday.",
              source: "system",
            },
          ],
          source: "whisper",
          overwriteReady: true,
          ...(failure ? { failureReason: failure } : {}),
        },
      ]);
    },
  );

  it("keeps a failure reported at pause in every later save", async () => {
    const failure = "Microphone AirPods sent no audio in 4.0 s.";
    mocks.stopTranscriptionEngine.mockResolvedValueOnce({ failure });
    await act(async () => {
      root.render(createElement(Harness));
      await settle();
    });
    await dispatch("meetings:start-transcription", { meetingId: "meeting-1" });
    await act(async () => {
      emitFinal(startedRunId(), "Before the break.", "system");
      await settle();
    });
    await dispatch("clips:recorder-pause");
    await dispatch("clips:recorder-resume");
    await act(async () => {
      emitFinal(resumedRunId(), "After the break.", "system");
      await settle();
    });
    await dispatch("clips:pill-stop", { meetingId: "meeting-1" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_500);
      await settle();
    });

    const saves = savedTranscripts();
    expect(saves.length).toBeGreaterThan(1);
    expect(saves.slice(-1).map((save) => save.fullText)).toEqual([
      "Them: Before the break.\n\nThem: After the break.",
    ]);
    expect(saves.map((save) => save.failureReason)).toEqual(
      saves.map(() => failure),
    );
  });

  it.each(["speech-engine-busy-dictation", "speech-engine-start-superseded"])(
    "hides internal meeting startup error %s",
    async (errorCode) => {
      mocks.startTranscriptionEngine.mockRejectedValueOnce(
        new Error(errorCode),
      );

      await act(async () => {
        root.render(createElement(Harness));
        await settle();
      });
      await dispatch("meetings:start-transcription", {
        meetingId: "meeting-1",
      });

      expect(mocks.emit).toHaveBeenCalledWith(
        "meetings:transcription-error",
        expect.objectContaining({ error: "Could not start notes." }),
      );
    },
  );
});
