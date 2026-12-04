import { afterEach, describe, expect, it, vi } from "vitest";

let lastExecArgs: string[] = [];
let ffmpegExitCode = 0;
let ffmpegProgressValues = [0.42];
let readFileCount = 0;
let deletedFiles: string[] = [];
let deleteFileFailure: Error | null = null;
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
    this.handlers.get("log")?.({ message: "frame=12 fps=30" });
    for (const progress of ffmpegProgressValues) {
      this.handlers.get("progress")?.({ progress });
    }
    return ffmpegExitCode;
  }

  async readFile(): Promise<Uint8Array> {
    readFileCount += 1;
    return new Uint8Array([1, 2, 3]);
  }

  async deleteFile(name: string): Promise<void> {
    deletedFiles.push(name);
    if (deleteFileFailure) throw deleteFileFailure;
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
  readFileCount = 0;
  deletedFiles = [];
  deleteFileFailure = null;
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
      { url: "/one.webm", width: 1920, height: 1080 },
      { url: "/two.webm", width: 0, height: 0 },
    ]);

    const filter = lastExecArgs[lastExecArgs.indexOf("-filter_complex") + 1];
    expect(filter).toContain(
      "[1:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2",
    );
    expect(result).toMatchObject({ width: 1920, height: 1080 });
  });

  it("keeps variable-frame-rate timestamps instead of duplicating frames", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });

    await exportConcat([
      { url: "/one.webm", width: 1280, height: 720 },
      { url: "/two.webm", width: 1280, height: 720 },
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
        { url: "/one.webm", width: 1280, height: 720 },
        { url: "/two.webm", width: 1280, height: 720 },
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
        },
        { url: "/clip.webm", width: 1280, height: 720 },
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

  it("rejects a failed ffmpeg command and removes its temporary files", async () => {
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
    expect(deletedFiles).toEqual(["input.webm", "output.mp4"]);
  });

  it("surfaces temporary-file cleanup failures after a successful export", async () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {},
    });
    deleteFileFailure = new Error("worker stopped before cleanup");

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
    ).rejects.toThrow("Failed to clean up ffmpeg export files");

    expect(readFileCount).toBe(1);
    expect(deletedFiles).toEqual(["input.webm", "output.mp4"]);
  });
});
