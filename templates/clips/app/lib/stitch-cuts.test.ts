import { afterEach, assert, expect, it, vi } from "vitest";

import { exportConcat, resetFfmpegInstance } from "./ffmpeg-export";

const execute = vi.hoisted(() => vi.fn(async (_args: string[]) => 0));
vi.mock("@ffmpeg/ffmpeg", () => ({
  FFmpeg: class {
    load = vi.fn();
    writeFile = vi.fn();
    readFile = () => new Uint8Array([1]);
    deleteFile = vi.fn();
    on = vi.fn();
    off = vi.fn();
    exec = execute;
  },
}));
vi.mock("@ffmpeg/util", () => ({
  fetchFile: () => new Uint8Array([1]),
  toBlobURL: (url: string) => url,
}));
afterEach(() => {
  resetFfmpegInstance();
  vi.unstubAllGlobals();
});

it("joins two trimmed recordings using each source's own video and audio clock", async () => {
  vi.stubGlobal("window", {});
  const dimensions = { width: 640, height: 360, durationMs: 90000 };
  const result = await exportConcat([
    { ...dimensions, url: "/first.webm", cuts: [{ startMs: 0, endMs: 1000 }] },
    {
      ...dimensions,
      url: "/second.webm",
      cuts: [{ startMs: 88000, endMs: 90000 }],
    },
  ]);
  expect(result.durationMs).toBe(177000);
  const call = execute.mock.calls[0];
  assert.isDefined(call, "Expected FFmpeg to run");
  const [args] = call;
  const graph = args[args.indexOf("-filter_complex") + 1];
  expect(graph).toContain("[0:v]trim=start=1:end=90");
  expect(graph).toContain("[0:a]atrim=start=1:end=90");
  expect(graph).toContain("[1:v]trim=start=0:end=88");
  expect(graph).toContain("[1:a]atrim=start=0:end=88");
  expect(graph).toContain("[v0][a0][v1][a1]concat=n=2:v=1:a=1");
});
