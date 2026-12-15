import { afterEach, describe, expect, it, vi } from "vitest";

const transcriptionEngineMocks = vi.hoisted(() => ({
  onFinalTranscript: vi.fn(),
  resetTranscriptionTimeline: vi.fn(),
  startTranscriptionEngine: vi.fn(),
  stopTranscriptionEngine: vi.fn(),
}));

vi.mock("./transcription-engine", async () => ({
  ...(await vi.importActual("./transcription-engine")),
  ...transcriptionEngineMocks,
}));

import {
  __test,
  shouldStartLocalRecordingTranscription,
  startTranscriptionCapture,
} from "./transcription-capture";

function result(transcript: string, isFinal: boolean) {
  return {
    isFinal,
    0: { transcript },
  };
}

describe("Web Speech transcription buffer", () => {
  it("keeps finalized text across recognition restarts", () => {
    const buffer = __test.createWebSpeechTranscriptBuffer();

    buffer.update({
      resultIndex: 0,
      results: [result("first session", true)],
    });
    expect(buffer.text()).toBe("first session");

    buffer.commitSession();
    buffer.update({
      resultIndex: 0,
      results: [result("second session", true)],
    });

    expect(buffer.text()).toBe("first session second session");
  });

  it("keeps trailing interim text when stopping", () => {
    const buffer = __test.createWebSpeechTranscriptBuffer();

    buffer.update({
      resultIndex: 0,
      results: [result("final text", true), result(" trailing interim", false)],
    });
    buffer.commitSession({ preserveInterim: true });

    expect(buffer.text()).toBe("final text trailing interim");
  });
});

class FakeSpeechRecognition {
  static instance: FakeSpeechRecognition | null = null;
  static starts = 0;
  static failNextStart = false;
  continuous = false;
  interimResults = false;
  lang = "";
  maxAlternatives = 0;
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onend: (() => void) | null = null;

  constructor() {
    FakeSpeechRecognition.instance = this;
  }

  start(): void {
    FakeSpeechRecognition.starts += 1;
    if (FakeSpeechRecognition.failNextStart) {
      FakeSpeechRecognition.failNextStart = false;
      throw new Error("InvalidStateError");
    }
  }

  stop(): void {}
  abort(): void {}
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  transcriptionEngineMocks.onFinalTranscript.mockReset();
  transcriptionEngineMocks.resetTranscriptionTimeline.mockReset();
  transcriptionEngineMocks.startTranscriptionEngine.mockReset();
  transcriptionEngineMocks.stopTranscriptionEngine.mockReset();
  delete (globalThis as { window?: unknown }).window;
  FakeSpeechRecognition.instance = null;
  FakeSpeechRecognition.starts = 0;
  FakeSpeechRecognition.failNextStart = false;
});

describe("Web Speech restart loop", () => {
  it("retries a restart that throws instead of ending transcription", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        SpeechRecognition: FakeSpeechRecognition,
        setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
        clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
      },
    });
    vi.useFakeTimers();

    const capture = await __test.startBrowserTranscriptionCapture();
    expect(capture).not.toBeNull();
    expect(FakeSpeechRecognition.starts).toBe(1);

    FakeSpeechRecognition.failNextStart = true;
    FakeSpeechRecognition.instance?.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeSpeechRecognition.starts).toBe(2);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(FakeSpeechRecognition.starts).toBe(3);

    await capture?.cancel();
  });
});

describe("local recording transcription", () => {
  it("does not open a microphone capture for a system-audio-only recording", () => {
    expect(shouldStartLocalRecordingTranscription(false)).toBe(false);
    expect(shouldStartLocalRecordingTranscription(true)).toBe(true);
  });

  it("keeps active recording time continuous while a pause is excluded", () => {
    let now = 1_000;
    const timeline = __test.createActiveTimeline(() => now);

    now = 6_000;
    timeline.pause();
    expect(timeline.current()).toBe(5_000);

    now = 26_000;
    expect(timeline.current()).toBe(5_000);

    timeline.resume();
    now = 29_000;
    expect(timeline.current()).toBe(8_000);
  });

  it("rebases the active timeline to the actual recording start", () => {
    let now = 1_000;
    const timeline = __test.createActiveTimeline(() => now);

    now = 4_000;
    timeline.reset();
    now = 5_250;

    expect(timeline.current()).toBe(1_250);
  });

  it("freezes the timeline before native pause shutdown latency", async () => {
    let now = 1_000;
    let finishPause!: () => void;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    transcriptionEngineMocks.onFinalTranscript.mockResolvedValue(() => {});
    transcriptionEngineMocks.startTranscriptionEngine.mockResolvedValue(
      "whisper",
    );
    transcriptionEngineMocks.stopTranscriptionEngine
      .mockImplementationOnce(
        () =>
          new Promise<{ failure: null }>((resolve) => {
            finishPause = () => resolve({ failure: null });
          }),
      )
      .mockResolvedValue({ failure: null });
    transcriptionEngineMocks.resetTranscriptionTimeline.mockResolvedValue(
      undefined,
    );

    const capture = await startTranscriptionCapture();
    expect(capture).not.toBeNull();

    now = 6_000;
    const pause = capture?.pause();
    now = 16_000;
    finishPause();
    await pause;
    now = 26_000;
    await capture?.resume();

    expect(
      transcriptionEngineMocks.resetTranscriptionTimeline,
    ).toHaveBeenLastCalledWith("whisper", expect.any(Number), 5_000);
    await capture?.cancel();
  });

  it("yields to a live meeting's transcription on start and on resume", async () => {
    transcriptionEngineMocks.onFinalTranscript.mockResolvedValue(() => {});
    transcriptionEngineMocks.startTranscriptionEngine.mockResolvedValue(
      "whisper",
    );
    transcriptionEngineMocks.stopTranscriptionEngine.mockResolvedValue({
      failure: null,
    });
    transcriptionEngineMocks.resetTranscriptionTimeline.mockResolvedValue(
      undefined,
    );

    const capture = await startTranscriptionCapture();
    await capture?.pause();
    await capture?.resume();

    const starts = transcriptionEngineMocks.startTranscriptionEngine.mock.calls;
    expect(starts).toHaveLength(2);
    for (const [options] of starts) {
      expect(options).toMatchObject({ yieldToActive: true });
    }
  });

  it("accepts pause-settling finals from an earlier run after resume", async () => {
    vi.useFakeTimers();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        setTimeout: (callback: () => void, ms: number) =>
          setTimeout(callback, ms),
      },
    });
    let onFinal:
      | ((event: {
          text: string;
          source: "mic";
          segments: Array<{ startMs: number; endMs: number; text: string }>;
          runId?: number;
        }) => void)
      | undefined;
    transcriptionEngineMocks.onFinalTranscript.mockImplementation(
      async (listener) => {
        onFinal = listener;
        return () => {};
      },
    );
    transcriptionEngineMocks.startTranscriptionEngine.mockResolvedValue(
      "whisper",
    );
    transcriptionEngineMocks.stopTranscriptionEngine.mockResolvedValue({
      failure: null,
    });
    transcriptionEngineMocks.resetTranscriptionTimeline.mockResolvedValue(
      undefined,
    );

    const capture = await startTranscriptionCapture();
    expect(capture).not.toBeNull();
    const firstRunId = transcriptionEngineMocks.startTranscriptionEngine.mock
      .calls[0][0].runId as number;
    const emitFinal = (runId: number, text: string) =>
      onFinal?.({
        text,
        source: "mic",
        segments: [{ startMs: 0, endMs: 100, text }],
        runId,
      });

    emitFinal(firstRunId, "before pause");
    await capture?.pause();
    await capture?.resume();
    const resumedRunId = transcriptionEngineMocks.startTranscriptionEngine.mock
      .calls[1][0].runId as number;
    expect(resumedRunId).toBeGreaterThan(firstRunId);

    emitFinal(firstRunId, "late final");
    await vi.advanceTimersByTimeAsync(1_501);
    emitFinal(firstRunId, "stale words");
    emitFinal(resumedRunId, "after resume");

    await capture?.pause();
    emitFinal(resumedRunId, "late while paused");
    vi.setSystemTime(Date.now() + 1_501);
    emitFinal(resumedRunId, "stale during long pause");

    const result = await capture?.stop();
    expect(result?.text).toBe(
      "Me: before pause\n\nMe: late final\n\nMe: after resume\n\nMe: late while paused",
    );
  });

  it("accepts a resumed-run final while the new engine is starting", async () => {
    vi.useFakeTimers();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        setTimeout: (callback: () => void, ms: number) =>
          setTimeout(callback, ms),
      },
    });
    let onFinal:
      | ((event: {
          text: string;
          source: "mic";
          segments: Array<{ startMs: number; endMs: number; text: string }>;
          runId?: number;
        }) => void)
      | undefined;
    let resolveResumeStart!: (engine: "whisper") => void;
    transcriptionEngineMocks.onFinalTranscript.mockImplementation(
      async (listener) => {
        onFinal = listener;
        return () => {};
      },
    );
    transcriptionEngineMocks.startTranscriptionEngine
      .mockResolvedValueOnce("whisper")
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveResumeStart = resolve;
          }),
      );
    transcriptionEngineMocks.stopTranscriptionEngine.mockResolvedValue({
      failure: null,
    });
    transcriptionEngineMocks.resetTranscriptionTimeline.mockResolvedValue(
      undefined,
    );

    const capture = await startTranscriptionCapture();
    expect(capture).not.toBeNull();
    await capture?.pause();
    const resume = capture?.resume();
    const resumedRunId = transcriptionEngineMocks.startTranscriptionEngine.mock
      .calls[1][0].runId as number;
    onFinal?.({
      runId: resumedRunId,
      text: "final during resume startup",
      source: "mic",
      segments: [
        { startMs: 0, endMs: 100, text: "final during resume startup" },
      ],
    });
    resolveResumeStart("whisper");
    await resume;
    await capture?.pause();
    vi.setSystemTime(Date.now() + 1_501);

    const result = await capture?.stop();
    expect(result?.text).toBe("Me: final during resume startup");
  });

  it.each([
    [
      "a microphone failure",
      "Microphone MacBook Pro Microphone sent only silence.",
    ],
    ["no failure", null],
  ])(
    "returns the system lines with the stopped run's failure when it reports %s",
    async (_label, failure) => {
      vi.useFakeTimers();
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: {
          setTimeout: (callback: () => void, ms: number) =>
            setTimeout(callback, ms),
        },
      });
      let onFinal:
        | ((event: {
            text: string;
            source: "system";
            segments: Array<{ startMs: number; endMs: number; text: string }>;
            runId?: number;
          }) => void)
        | undefined;
      transcriptionEngineMocks.onFinalTranscript.mockImplementation(
        async (listener) => {
          onFinal = listener;
          return () => {};
        },
      );
      transcriptionEngineMocks.startTranscriptionEngine.mockResolvedValue(
        "whisper",
      );
      transcriptionEngineMocks.stopTranscriptionEngine.mockResolvedValue({
        failure,
      });

      const capture = await startTranscriptionCapture();
      const startOptions = transcriptionEngineMocks.startTranscriptionEngine
        .mock.lastCall?.[0] as { runId: number };
      onFinal?.({
        runId: startOptions.runId,
        text: "The launch moves to Thursday.",
        source: "system",
        segments: [
          { startMs: 0, endMs: 100, text: "The launch moves to Thursday." },
        ],
      });
      const stopped = capture?.stop();
      await vi.advanceTimersByTimeAsync(1_500);
      const result = await stopped;

      expect(result?.text).toBe("Them: The launch moves to Thursday.");
      expect(result?.failureReason).toBe(failure ?? undefined);
    },
  );

  it("keeps a failure reported at pause after a clean final stop", async () => {
    vi.useFakeTimers();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        setTimeout: (callback: () => void, ms: number) =>
          setTimeout(callback, ms),
      },
    });
    const failure = "Microphone AirPods sent no audio in 4.0 s.";
    transcriptionEngineMocks.onFinalTranscript.mockResolvedValue(() => {});
    transcriptionEngineMocks.startTranscriptionEngine.mockResolvedValue(
      "whisper",
    );
    transcriptionEngineMocks.stopTranscriptionEngine
      .mockResolvedValueOnce({ failure })
      .mockResolvedValue({ failure: null });
    transcriptionEngineMocks.resetTranscriptionTimeline.mockResolvedValue(
      undefined,
    );

    const capture = await startTranscriptionCapture();
    await capture?.pause();
    await capture?.resume();
    const stopped = capture?.stop();
    await vi.advanceTimersByTimeAsync(1_500);

    expect((await stopped)?.failureReason).toBe(failure);
  });

  it("does not return a stop that threw as a clean transcript", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    transcriptionEngineMocks.onFinalTranscript.mockResolvedValue(() => {});
    transcriptionEngineMocks.startTranscriptionEngine.mockResolvedValue(
      "whisper",
    );
    transcriptionEngineMocks.stopTranscriptionEngine.mockRejectedValue(
      new Error("IPC closed"),
    );

    const capture = await startTranscriptionCapture();

    expect((await capture?.stop())?.failureReason).toBe(
      "Local transcription did not stop cleanly: IPC closed",
    );
  });

  it("keeps the timeline live when the native pause fails", async () => {
    let now = 1_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    transcriptionEngineMocks.onFinalTranscript.mockResolvedValue(() => {});
    transcriptionEngineMocks.startTranscriptionEngine.mockResolvedValue(
      "whisper",
    );
    transcriptionEngineMocks.stopTranscriptionEngine
      .mockRejectedValueOnce(new Error("pause failed"))
      .mockResolvedValue({ failure: null });
    transcriptionEngineMocks.resetTranscriptionTimeline.mockResolvedValue(
      undefined,
    );

    const capture = await startTranscriptionCapture();
    expect(capture).not.toBeNull();

    now = 6_000;
    await capture?.pause();
    now = 26_000;
    await capture?.resume();
    now = 29_000;
    await capture?.pause();
    now = 40_000;
    await capture?.resume();

    expect(
      transcriptionEngineMocks.resetTranscriptionTimeline,
    ).toHaveBeenLastCalledWith("whisper", expect.any(Number), 28_000);
  });

  it("stops a resumed engine when cleanup wins during timeline rebasing", async () => {
    let finishReset!: () => void;
    transcriptionEngineMocks.onFinalTranscript.mockResolvedValue(() => {});
    transcriptionEngineMocks.startTranscriptionEngine
      .mockResolvedValueOnce("whisper")
      .mockResolvedValueOnce("macos-native");
    transcriptionEngineMocks.stopTranscriptionEngine.mockResolvedValue({
      failure: null,
    });
    transcriptionEngineMocks.resetTranscriptionTimeline.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishReset = resolve;
        }),
    );

    const capture = await startTranscriptionCapture();
    expect(capture).not.toBeNull();
    await capture?.pause();

    const resume = capture?.resume();
    await vi.waitFor(() => {
      expect(
        transcriptionEngineMocks.resetTranscriptionTimeline,
      ).toHaveBeenCalledWith(
        "macos-native",
        expect.any(Number),
        expect.any(Number),
      );
    });
    await capture?.cancel();
    finishReset();
    await resume;

    expect(
      transcriptionEngineMocks.stopTranscriptionEngine,
    ).toHaveBeenLastCalledWith("macos-native", expect.any(Number));
  });

  it("keeps the timeline paused when the native resume fails", async () => {
    let now = 1_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    transcriptionEngineMocks.onFinalTranscript.mockResolvedValue(() => {});
    transcriptionEngineMocks.startTranscriptionEngine
      .mockResolvedValueOnce("whisper")
      .mockRejectedValueOnce(new Error("resume failed"))
      .mockResolvedValueOnce("whisper");
    transcriptionEngineMocks.stopTranscriptionEngine.mockResolvedValue({
      failure: null,
    });
    transcriptionEngineMocks.resetTranscriptionTimeline.mockResolvedValue(
      undefined,
    );

    const capture = await startTranscriptionCapture();
    expect(capture).not.toBeNull();

    now = 6_000;
    await capture?.pause();
    now = 26_000;
    await capture?.resume();
    now = 29_000;
    await capture?.resume();

    expect(
      transcriptionEngineMocks.resetTranscriptionTimeline,
    ).toHaveBeenLastCalledWith("whisper", expect.any(Number), 5_000);
  });
});
