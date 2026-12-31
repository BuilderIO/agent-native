import { afterEach, describe, expect, it, vi } from "vitest";

let lastExecArgs: string[] = [];
let ffmpegExitCode = 0;
let ffmpegProgressValues = [0.42];
let outputTime: number | undefined;
let readFileCount = 0;
let hangExec = false;
let execStarted = false;
let terminated = false;
const originalDocument = (globalThis as { document?: unknown }).document;

class FakeFfmpeg {
  private handlers = new Map<string, (payload: unknown) => void>();

  on(event: string, handler: (payload: unknown) => void): void {
    this.handlers.set(event, handler);
  }

  off(event: string, handler: (payload: unknown) => void): void {
    if (this.handlers.get(event) === handler) this.handlers.delete(event);
  }

  async load(): Promise<void> {}

  async writeFile(): Promise<void> {}

  async exec(args: string[]): Promise<number> {
    lastExecArgs = args;
    execStarted = true;
    if (hangExec) return new Promise<number>(() => {});
    this.handlers.get("log")?.({ message: "frame=12 fps=30" });
    // ffmpeg.wasm's ratio follows the first input; `time` is the output clock.
    for (const progress of ffmpegProgressValues) {
      this.handlers.get("progress")?.({
        progress,
        time: outputTime,
      });
    }
    return ffmpegExitCode;
  }

  terminate(): void {
    terminated = true;
  }

  async ffprobe(): Promise<number> {
    return -1;
  }

  async readFile(name: string): Promise<Uint8Array | string> {
    if (name.endsWith(".json"))
      return JSON.stringify({
        streams: [{ codec_type: "video" }, { codec_type: "audio" }],
      });
    readFileCount += 1;
    return new Uint8Array([1, 2, 3]);
  }
}

vi.mock("@ffmpeg/ffmpeg", () => ({ FFmpeg: FakeFfmpeg }));
vi.mock("@ffmpeg/util", () => ({
  fetchFile: vi.fn(async () => new Uint8Array([4, 5, 6])),
  toBlobURL: vi.fn(async (url: string) => url),
}));

import {
  exportConcat,
  exportMp4,
  resetFfmpegInstance,
  withTimeout,
  type ExportProgress,
} from "./ffmpeg-export";

const originalWindow = (globalThis as { window?: unknown }).window;

afterEach(() => {
  lastExecArgs = [];
  ffmpegExitCode = 0;
  ffmpegProgressValues = [0.42];
  outputTime = undefined;
  readFileCount = 0;
  hangExec = false;
  execStarted = false;
  terminated = false;
  vi.useRealTimers();
  resetFfmpegInstance();
  if (originalDocument === undefined) {
    Reflect.deleteProperty(globalThis, "document");
  } else {
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: originalDocument,
    });
  }
  if (originalWindow === undefined) {
    Reflect.deleteProperty(globalThis, "window");
  } else {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: originalWindow,
    });
  }
});

describe("exportConcat", () => {
  it("rejects stalled media work and runs timeout cleanup", async () => {
    vi.useFakeTimers();
    const onTimeout = vi.fn();
    const result = withTimeout(
      new Promise<never>(() => {}),
      25,
      "Loading recording timed out",
      onTimeout,
    );
    const outcome = result.then(
      () => null,
      (error: Error) => error,
    );

    await vi.advanceTimersByTimeAsync(25);
    expect(await outcome).toMatchObject({
      message: "Loading recording timed out",
    });
    expect(onTimeout).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it("normalizes differently sized recordings before concatenating", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: () => ({
          videoWidth: 1920,
          videoHeight: 1050,
          onloadedmetadata: null as (() => void) | null,
          onerror: null as (() => void) | null,
          load() {
            queueMicrotask(() => this.onloadedmetadata?.());
          },
          removeAttribute() {},
        }),
      },
    });

    const result = await exportConcat([
      { url: "/one.webm", width: 1920, height: 1080, durationMs: 1_000 },
      { url: "/two.webm", width: 0, height: 0, durationMs: 1_000 },
    ]);

    const filter = lastExecArgs[lastExecArgs.indexOf("-filter_complex") + 1];
    expect(filter).toContain(
      "[1:v]settb=AVTB,setpts='if(eq(N,0),0,PTS-0/TB)',scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2",
    );
    expect(result).toMatchObject({ width: 1920, height: 1080 });
  });

  it("applies each source's persisted cuts and reports the trimmed duration", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });

    const result = await exportConcat([
      {
        url: "/one.webm",
        width: 1920,
        height: 1080,
        durationMs: 5_000,
        cuts: [{ startMs: 1_000, endMs: 2_000 }],
      },
      { url: "/two.webm", width: 1920, height: 1080, durationMs: 3_000 },
    ]);

    const filter = lastExecArgs[lastExecArgs.indexOf("-filter_complex") + 1];
    expect(filter).toContain(
      "[0:v]trim=start=0:end=1,settb=AVTB,setpts='if(eq(N,0),0,PTS-0/TB)'",
    );
    expect(filter).toContain(
      "[0:v]trim=start=2:end=5,settb=AVTB,setpts='if(eq(N,0),0,PTS-2/TB)'",
    );
    expect(filter).toContain("atrim=start=2:end=5,asetpts=PTS-2/TB");
    expect(filter).not.toContain("[1:v]trim");
    expect(filter).toContain("concat=n=3:v=1:a=1");
    expect(result.durationMs).toBe(7_000);
  });

  it("refuses a source whose cuts leave nothing to combine", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });

    await expect(
      exportConcat([
        {
          url: "/one.webm",
          width: 1920,
          height: 1080,
          durationMs: 5_000,
          cuts: [{ startMs: 0, endMs: 5_000 }],
        },
        { url: "/two.webm", width: 1920, height: 1080, durationMs: 3_000 },
      ]),
    ).rejects.toThrow("Recording 1 has nothing left after its cuts.");
    expect(execStarted).toBe(false);
  });

  it("reports progress along the combined output, not the first input", async () => {
    outputTime = 3_500_000;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });

    const updates: ExportProgress[] = [];
    await exportConcat(
      [
        {
          url: "/one.webm",
          width: 1920,
          height: 1080,
          durationMs: 5_000,
          cuts: [{ startMs: 1_000, endMs: 2_000 }],
        },
        { url: "/two.webm", width: 1920, height: 1080, durationMs: 3_000 },
      ],
      (progress) => updates.push(progress),
    );

    // 3.5 s written of the 7 s output.
    expect(
      updates.find((progress) => progress.stage === "encoding")?.progress,
    ).toBe(0.5);
    expect(updates[updates.length - 1]).toMatchObject({
      progress: 1,
      stage: "finalizing",
    });
  });

  it("gives a long combined video more than the fixed encode budget", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    vi.useFakeTimers();
    hangExec = true;

    const outcome = exportConcat([
      { url: "/one.webm", width: 1920, height: 1080, durationMs: 3_600_000 },
      { url: "/two.webm", width: 1920, height: 1080, durationMs: 3_600_000 },
    ]).then(
      () => null,
      (error: Error) => error,
    );
    await vi.waitFor(() => expect(execStarted).toBe(true));

    await vi.advanceTimersByTimeAsync(16 * 60 * 1000);
    expect(terminated).toBe(false);

    await vi.advanceTimersByTimeAsync(6 * 60 * 60 * 1000);
    expect(await outcome).toMatchObject({ name: "ExportTimeoutError" });
    expect(terminated).toBe(true);
  });

  it("keeps variable-frame-rate timestamps instead of duplicating frames", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });

    await exportConcat([
      { url: "/one.webm", width: 1280, height: 720, durationMs: 1000 },
      { url: "/two.webm", width: 1280, height: 720, durationMs: 1000 },
    ]);

    const flag = lastExecArgs.indexOf("-fps_mode");
    expect(flag).toBeGreaterThan(-1);
    expect(lastExecArgs[flag + 1]).toBe("vfr");
    expect(flag).toBeGreaterThan(lastExecArgs.indexOf("-filter_complex"));
    expect(flag).toBeLessThan(lastExecArgs.indexOf("stitched.mp4"));
    expect(lastExecArgs).not.toContain("-r");
  });

  it("reports invalid progress ratios as unavailable", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    ffmpegProgressValues = [
      -0.42,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      1.7,
      0.6,
    ];
    const updates: ExportProgress[] = [];

    await exportConcat(
      [
        { url: "/one.webm", width: 1280, height: 720, durationMs: 1000 },
        { url: "/two.webm", width: 1280, height: 720, durationMs: 1000 },
      ],
      (progress) => updates.push(progress),
    );

    expect(
      updates
        .filter((progress) => progress.stage === "encoding")
        .map((progress) => progress.progress),
    ).toEqual([null, null, null, null, 0.6]);
  });

  it("uses supplied dimensions for fragmented MP4 sources", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: () => {
          throw new Error("fragmented MP4 metadata should not be probed");
        },
      },
    });

    await expect(
      exportConcat([
        {
          url: "/rewind.mp4",
          format: "mp4",
          width: 1920,
          height: 1080,
          durationMs: 1_000,
        },
        { url: "/clip.webm", width: 1280, height: 720, durationMs: 1_000 },
      ]),
    ).resolves.toMatchObject({ width: 1920, height: 1080 });
  });
});

describe("exportMp4 progress", () => {
  it("keeps ffmpeg log updates within the percentage range", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });

    const updates: ExportProgress[] = [];
    await exportMp4(
      {
        id: "rec-1",
        videoUrl: "/api/video/rec-1",
        durationMs: 1_000,
        videoFormat: "webm",
      },
      null,
      (progress) => updates.push(progress),
    );

    expect(updates.some((progress) => progress.message)).toBe(true);
    expect(
      updates.every(
        (progress) => progress.progress !== null && progress.progress >= 0,
      ),
    ).toBe(true);
    expect(
      updates.every(
        (progress) => progress.progress !== null && progress.progress <= 1,
      ),
    ).toBe(true);
    expect(updates.find((progress) => progress.message)?.progress).toBe(0);
  });

  it("discards the worker and its files after a failed command", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    ffmpegExitCode = 1;

    await expect(
      exportMp4(
        {
          id: "rec-1",
          videoUrl: "/api/video/rec-1",
          durationMs: 1_000,
          videoFormat: "webm",
        },
        null,
      ),
    ).rejects.toThrow("ffmpeg MP4 export failed with exit code 1");

    expect(readFileCount).toBe(0);
    expect(terminated).toBe(true);
  });

  it("discards the worker and its files after a successful export", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });

    await expect(
      exportMp4(
        {
          id: "rec-1",
          videoUrl: "/api/video/rec-1",
          durationMs: 1_000,
          videoFormat: "webm",
        },
        null,
      ),
    ).resolves.toMatchObject({ durationMs: 1000 });

    expect(readFileCount).toBe(1);
    expect(terminated).toBe(true);
  });

  it("downloads unedited MP4 recordings directly without loading ffmpeg", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      arrayBuffer: async () => new Uint8Array([9, 8, 7]).buffer,
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      const updates: ExportProgress[] = [];
      const result = await exportMp4(
        {
          id: "rec-mp4",
          videoUrl: "/api/video/rec-mp4",
          durationMs: 20_000,
          videoFormat: "mp4",
          title: "My Clip",
        },
        null,
        (progress) => updates.push(progress),
      );

      expect(execStarted).toBe(false);
      expect(fetchMock).toHaveBeenCalledWith("/api/video/rec-mp4", {
        credentials: "include",
      });
      expect(result.filename).toBe("My-Clip.mp4");
      expect(result.durationMs).toBe(20_000);
      expect(result.blob.type).toBe("video/mp4");
      expect(updates).toEqual([
        { progress: 0, stage: "preparing" },
        { progress: 1, stage: "finalizing" },
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("uses the ultrafast preset when transcoding WebM or trimmed MP4s", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });

    await exportMp4(
      {
        id: "rec-trim",
        videoUrl: "/api/video/rec-trim",
        durationMs: 20_000,
        videoFormat: "mp4",
      },
      {
        version: 1,
        trims: [{ startMs: 0, endMs: 1_000, excluded: true }],
        blurs: [],
      },
    );

    const presetIndex = lastExecArgs.indexOf("-preset");
    expect(presetIndex).toBeGreaterThan(-1);
    expect(lastExecArgs[presetIndex + 1]).toBe("ultrafast");
  });
});
