// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  useVoiceDictation,
  type VoiceDictationApi,
} from "./useVoiceDictation.js";

class FakeSpeechRecognition {
  static last: FakeSpeechRecognition | undefined;
  continuous = false;
  interimResults = false;
  lang = "";
  onaudiostart: (() => void) | undefined;
  onresult: ((event: unknown) => void) | undefined;
  onerror: ((event: { error?: string }) => void) | undefined;
  onend: (() => void) | undefined;
  started = false;

  constructor() {
    FakeSpeechRecognition.last = this;
  }

  start() {
    this.started = true;
  }
  stop() {}
  abort() {}
}

class FakeMediaRecorder {
  static last: FakeMediaRecorder | undefined;
  static isTypeSupported = () => true;
  ondataavailable: ((event: unknown) => void) | undefined;
  onstop: (() => void) | undefined;
  mimeType = "audio/webm";
  started = false;

  constructor() {
    FakeMediaRecorder.last = this;
  }

  start() {
    this.started = true;
  }
  stop() {}
}

function stubSpeechEnvironment(getUserMedia = vi.fn()) {
  FakeSpeechRecognition.last = undefined;
  FakeMediaRecorder.last = undefined;
  vi.stubGlobal("SpeechRecognition", FakeSpeechRecognition);
  vi.stubGlobal("webkitSpeechRecognition", FakeSpeechRecognition);
  vi.stubGlobal("MediaRecorder", undefined);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("{}", { status: 404 })),
  );
  return getUserMedia;
}

async function renderVoiceDictation(
  onTranscript = vi.fn(),
  onLiveUpdate = vi.fn(),
) {
  const seen: VoiceDictationApi[] = [];
  function Probe() {
    seen.push(useVoiceDictation({ onTranscript, onLiveUpdate }));
    return null;
  }
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<Probe />);
  });
  return {
    latest: () => seen[seen.length - 1]!,
    async cleanup() {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useVoiceDictation — browser speech path", () => {
  it("delivers each final result once per recognition session", async () => {
    stubSpeechEnvironment();
    const onTranscript = vi.fn();
    const onLiveUpdate = vi.fn();
    const probe = await renderVoiceDictation(onTranscript, onLiveUpdate);
    await act(async () => {
      await probe.latest().start();
    });
    const first = FakeSpeechRecognition.last!;
    const firstResult = { 0: { transcript: "hello " }, isFinal: true };
    const secondResult = { 0: { transcript: "hello" }, isFinal: true };
    await act(async () => {
      first.onresult?.({ resultIndex: 0, results: [firstResult] });
      first.onresult?.({ resultIndex: 0, results: [firstResult] });
      first.onresult?.({
        resultIndex: 1,
        results: [firstResult, secondResult],
      });
    });
    expect(onLiveUpdate).toHaveBeenLastCalledWith("hello hello", "");
    await act(async () => {
      probe.latest().stop();
      first.onend?.();
    });
    expect(onTranscript).toHaveBeenNthCalledWith(1, "hello hello");

    await act(async () => {
      await probe.latest().start();
    });
    const second = FakeSpeechRecognition.last!;
    expect(second).not.toBe(first);
    await act(async () => {
      second.onresult?.({ resultIndex: 0, results: [secondResult] });
      probe.latest().stop();
      second.onend?.();
    });
    expect(onTranscript).toHaveBeenNthCalledWith(2, "hello");
    expect(onTranscript).toHaveBeenCalledTimes(2);
    await probe.cleanup();
  });

  it("reports a session that ends before the microphone ever opened", async () => {
    stubSpeechEnvironment();
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    const recognition = FakeSpeechRecognition.last!;
    expect(recognition.started).toBe(true);
    await act(async () => {
      recognition.onerror?.({ error: "aborted" });
      recognition.onend?.();
    });

    expect(probe.latest().state).toBe("error");
    expect(probe.latest().errorMessage).toContain(
      "stopped before it captured any audio",
    );
    await probe.cleanup();
  });

  it("treats a silent but live session as an ordinary empty result", async () => {
    stubSpeechEnvironment(vi.fn().mockRejectedValue(new Error("no device")));
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    const recognition = FakeSpeechRecognition.last!;
    await act(async () => {
      recognition.onaudiostart?.();
      recognition.onerror?.({ error: "no-speech" });
      recognition.onend?.();
    });

    expect(probe.latest().state).toBe("idle");
    expect(probe.latest().errorMessage).toBeNull();
    await probe.cleanup();
  });

  it("keeps a reported speech error visible when `end` follows `error`", async () => {
    stubSpeechEnvironment(vi.fn().mockResolvedValue({ getTracks: () => [] }));
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    const recognition = FakeSpeechRecognition.last!;
    await act(async () => {
      recognition.onaudiostart?.();
      recognition.onerror?.({ error: "network" });
      recognition.onend?.();
    });

    expect(probe.latest().state).toBe("error");
    expect(probe.latest().errorMessage).toContain("couldn't reach its service");
    await probe.cleanup();
  });

  it("falls back to the upload path when the speech service is unreachable", async () => {
    stubSpeechEnvironment(vi.fn().mockResolvedValue({ getTracks: () => [] }));
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    await act(async () => {
      FakeSpeechRecognition.last!.onaudiostart?.();
      FakeSpeechRecognition.last!.onerror?.({ error: "network" });
      FakeSpeechRecognition.last!.onend?.();
    });
    await act(async () => {});

    expect(FakeMediaRecorder.last?.started).toBe(true);
    expect(probe.latest().state).toBe("recording");
    expect(probe.latest().errorMessage).toBeNull();
    await probe.cleanup();
  });

  it("delivers partial speech instead of failing over after a mid-session drop", async () => {
    stubSpeechEnvironment(vi.fn().mockResolvedValue({ getTracks: () => [] }));
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    await act(async () => {
      const recognition = FakeSpeechRecognition.last!;
      recognition.onaudiostart?.();
      recognition.onresult?.({
        resultIndex: 0,
        results: [{ 0: { transcript: "make it blue" }, isFinal: true }],
      });
      recognition.onerror?.({ error: "network" });
      recognition.onend?.();
    });
    await act(async () => {});

    expect(FakeMediaRecorder.last).toBeUndefined();
    expect(probe.latest().state).toBe("idle");
    await probe.cleanup();
  });

  it("falls back to the upload path when the recognizer has no speech backend", async () => {
    const getUserMedia = stubSpeechEnvironment(
      vi.fn().mockResolvedValue({ getTracks: () => [] }),
    );
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    await act(async () => {
      FakeSpeechRecognition.last!.onerror?.({ error: "aborted" });
      FakeSpeechRecognition.last!.onend?.();
    });
    await act(async () => {});

    expect(getUserMedia).toHaveBeenCalled();
    expect(FakeMediaRecorder.last?.started).toBe(true);
    expect(probe.latest().state).toBe("recording");
    expect(probe.latest().errorMessage).toBeNull();
    await probe.cleanup();
  });

  it("does not retry through the upload path after a denied microphone", async () => {
    stubSpeechEnvironment(vi.fn().mockResolvedValue({ getTracks: () => [] }));
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    await act(async () => {
      FakeSpeechRecognition.last!.onerror?.({ error: "not-allowed" });
      FakeSpeechRecognition.last!.onend?.();
    });
    await act(async () => {});

    expect(FakeMediaRecorder.last).toBeUndefined();
    expect(probe.latest().state).toBe("error");
    expect(probe.latest().errorMessage).toContain("site controls icon");
    await probe.cleanup();
  });

  it("opens the meter capture only after recognition owns the microphone", async () => {
    const getUserMedia = stubSpeechEnvironment(
      vi.fn().mockResolvedValue({ getTracks: () => [] }),
    );
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    expect(getUserMedia).not.toHaveBeenCalled();
    await act(async () => {
      FakeSpeechRecognition.last!.onaudiostart?.();
    });
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    await probe.cleanup();
  });
});

async function startOpenAiDictation(
  onTranscript: Parameters<typeof renderVoiceDictation>[0],
) {
  stubSpeechEnvironment(vi.fn().mockResolvedValue({ getTracks: () => [] }));
  vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) =>
      String(input).endsWith("/application-state/voice-transcription-prefs")
        ? Promise.resolve(
            new Response(JSON.stringify({ provider: "openai" }), {
              status: 200,
            }),
          )
        : Promise.resolve(new Response("{}", { status: 404 })),
    ),
  );
  const onLiveUpdate = vi.fn();
  const probe = await renderVoiceDictation(onTranscript, onLiveUpdate);
  await act(async () => {
    await probe.latest().start();
  });
  const live = FakeSpeechRecognition.last;
  const recorder = FakeMediaRecorder.last;
  if (!live || !recorder?.started) throw new Error("recording did not start");
  return {
    probe,
    live,
    onLiveUpdate,
    async stopWithoutAudio() {
      await act(async () => {
        probe.latest().stop();
        await recorder.onstop?.();
      });
    },
  };
}

describe("useVoiceDictation — upload path live preview", () => {
  it("delivers a repeated final result once when no audio was recorded", async () => {
    const onTranscript = vi.fn();
    const { probe, live, onLiveUpdate, stopWithoutAudio } =
      await startOpenAiDictation(onTranscript);

    const sentence = { 0: { transcript: "make it blue " }, isFinal: true };
    await act(async () => {
      live.onresult?.({ resultIndex: 0, results: [sentence] });
      live.onresult?.({ resultIndex: 0, results: [sentence] });
    });
    expect(onLiveUpdate).toHaveBeenLastCalledWith("make it blue ", "");

    await stopWithoutAudio();
    expect(onTranscript).toHaveBeenCalledTimes(1);
    expect(onTranscript).toHaveBeenCalledWith("make it blue");
    await probe.cleanup();
  });

  it("keeps final results after the live recognizer restarts", async () => {
    const onTranscript = vi.fn();
    const { probe, live, stopWithoutAudio } =
      await startOpenAiDictation(onTranscript);

    await act(async () => {
      live.onresult?.({
        resultIndex: 0,
        results: [{ 0: { transcript: "one " }, isFinal: true }],
      });
      live.onend?.();
      live.onresult?.({
        resultIndex: 0,
        results: [{ 0: { transcript: "two" }, isFinal: true }],
      });
    });

    await stopWithoutAudio();
    expect(onTranscript).toHaveBeenCalledTimes(1);
    expect(onTranscript).toHaveBeenCalledWith("one two");
    await probe.cleanup();
  });
});

function stubUploadEnvironment(getUserMedia: ReturnType<typeof vi.fn>) {
  stubSpeechEnvironment(getUserMedia);
  vi.stubGlobal("SpeechRecognition", undefined);
  vi.stubGlobal("webkitSpeechRecognition", undefined);
  vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
}

describe("useVoiceDictation — microphone access", () => {
  it("asks for the microphone and records in one start", async () => {
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [] });
    stubUploadEnvironment(getUserMedia);
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(FakeMediaRecorder.last?.started).toBe(true);
    expect(probe.latest().state).toBe("recording");
    await probe.cleanup();
  });

  it("explains a denied microphone and stays retryable", async () => {
    const denied = Object.assign(new Error("Permission denied"), {
      name: "NotAllowedError",
    });
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(denied)
      .mockResolvedValue({ getTracks: () => [] });
    stubUploadEnvironment(getUserMedia);
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    expect(probe.latest().state).toBe("error");
    expect(probe.latest().errorMessage).toContain("site controls icon");

    await act(async () => {
      await probe.latest().start();
    });
    expect(probe.latest().state).toBe("recording");
    expect(probe.latest().errorMessage).toBeNull();
    await probe.cleanup();
  });

  it("explains a missing microphone", async () => {
    const missing = Object.assign(new Error("Requested device not found"), {
      name: "NotFoundError",
    });
    stubUploadEnvironment(vi.fn().mockRejectedValue(missing));
    const probe = await renderVoiceDictation();
    await act(async () => {
      await probe.latest().start();
    });

    expect(probe.latest().state).toBe("error");
    expect(probe.latest().errorMessage).toContain("No microphone was found");
    await probe.cleanup();
  });
});

describe("useVoiceDictation — cancelled transcription", () => {
  it("drops a cancelled transcription that returns after a new recording starts", async () => {
    stubSpeechEnvironment(vi.fn().mockResolvedValue({ getTracks: () => [] }));
    vi.stubGlobal("SpeechRecognition", undefined);
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    let respond: (response: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) =>
        String(input).endsWith("/transcribe-voice")
          ? new Promise<Response>((resolve) => {
              respond = resolve;
            })
          : Promise.resolve(new Response("{}", { status: 404 })),
      ),
    );
    const onTranscript = vi.fn();
    const seen: VoiceDictationApi[] = [];
    function Probe() {
      seen.push(useVoiceDictation({ onTranscript }));
      return null;
    }
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => root.render(<Probe />));
    const latest = () => seen[seen.length - 1]!;

    await act(async () => {
      await latest().start();
    });
    const first = FakeMediaRecorder.last!;
    await act(async () => {
      first.ondataavailable?.({ data: new Blob(["audio"]) });
      void first.onstop?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(latest().state).toBe("transcribing");

    act(() => latest().cancel());
    expect(latest().state).toBe("idle");
    await act(async () => {
      await latest().start();
    });
    expect(FakeMediaRecorder.last).not.toBe(first);
    expect(latest().state).toBe("recording");

    await act(async () => {
      respond(
        new Response(JSON.stringify({ text: "the cancelled words" }), {
          status: 200,
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onTranscript).not.toHaveBeenCalled();
    expect(latest().state).toBe("recording");
    await act(async () => root.unmount());
    container.remove();
  });

  it("stops a cancelled start's microphone instead of recording into the next one", async () => {
    const opened: Array<(stream: MediaStream) => void> = [];
    stubSpeechEnvironment(
      vi.fn(
        () =>
          new Promise<MediaStream>((resolve) => {
            opened.push(resolve);
          }),
      ),
    );
    vi.stubGlobal("SpeechRecognition", undefined);
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    const probe = await renderVoiceDictation();
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

    await act(async () => {
      void probe.latest().start();
      await flush();
    });
    expect(opened).toHaveLength(1);
    act(() => probe.latest().cancel());
    await act(async () => {
      void probe.latest().start();
      await flush();
    });
    expect(opened).toHaveLength(2);

    const staleStop = vi.fn();
    await act(async () => {
      opened[0]!({
        getTracks: () => [{ stop: staleStop }],
      } as unknown as MediaStream);
      await flush();
    });
    expect(staleStop).toHaveBeenCalled();
    expect(FakeMediaRecorder.last).toBeUndefined();

    await act(async () => {
      opened[1]!({ getTracks: () => [] } as unknown as MediaStream);
      await flush();
    });
    expect(FakeMediaRecorder.last?.started).toBe(true);
    expect(probe.latest().state).toBe("recording");
    await probe.cleanup();
  });

  it("drops a transcript whose response body finishes after cancel", async () => {
    stubSpeechEnvironment(vi.fn().mockResolvedValue({ getTracks: () => [] }));
    vi.stubGlobal("SpeechRecognition", undefined);
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    let finishBody: (body: { text: string }) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) =>
        String(input).endsWith("/transcribe-voice")
          ? Promise.resolve({
              ok: true,
              status: 200,
              json: () =>
                new Promise((resolve) => {
                  finishBody = resolve;
                }),
            })
          : Promise.resolve(new Response("{}", { status: 404 })),
      ),
    );
    const onTranscript = vi.fn();
    const seen: VoiceDictationApi[] = [];
    function Probe() {
      seen.push(useVoiceDictation({ onTranscript }));
      return null;
    }
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => root.render(<Probe />));
    const latest = () => seen[seen.length - 1]!;

    await act(async () => {
      await latest().start();
    });
    await act(async () => {
      FakeMediaRecorder.last!.ondataavailable?.({ data: new Blob(["audio"]) });
      void FakeMediaRecorder.last!.onstop?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(latest().state).toBe("transcribing");

    act(() => latest().cancel());
    await act(async () => {
      finishBody({ text: "too late" });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(onTranscript).not.toHaveBeenCalled();
    expect(latest().state).toBe("idle");
    await act(async () => root.unmount());
    container.remove();
  });
});
