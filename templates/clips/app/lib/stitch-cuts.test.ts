import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, assert, expect, it, vi } from "vitest";

import { probeHasAudioStream, runFfmpeg } from "../../server/lib/video-remux";
import { exportMp4, exportConcat, resetFfmpegInstance } from "./ffmpeg-export";

const execute = vi.hoisted(() => vi.fn(async (_args: string[]) => 0));
const silent = new Set<string>();
vi.mock("@ffmpeg/ffmpeg", () => ({
  FFmpeg: class {
    load = vi.fn();
    writeFile = vi.fn();
    ffprobe = vi.fn();
    terminate = vi.fn();
    readFile(name: string) {
      if (!name.endsWith(".json")) return new Uint8Array([1]);
      const streams = [{ codec_type: "video" }];
      if (!silent.has(name.slice(0, -5))) streams.push({ codec_type: "audio" });
      return JSON.stringify({ streams });
    }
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
  silent.clear();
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
  expect(graph).toContain("atrim=start=1:end=90,asetpts=PTS-1/TB[a0]");
  expect(graph).toContain("[1:v]trim=start=0:end=88");
  expect(graph).toContain("atrim=start=0:end=88,asetpts=PTS-0/TB[a1]");
  expect(graph).toContain("[v0][a0][v1][a1]concat=n=2:v=1:a=1");
});

it.each([
  "export",
  "join",
  "export opening",
  "join opening",
  "join late audio",
  "join late picture",
])("keeps picture and sound on the same clock during %s", async (mode) => {
  vi.stubGlobal("window", {});
  const dir = await mkdtemp(join(tmpdir(), "clips-export-sync-"));
  try {
    const input = join(dir, "source.mkv");
    const picture = join(dir, "pixels.gray"),
      sound = join(dir, "audio.raw");
    const opening = mode.includes("opening");
    const late = mode.includes("late");
    const start =
      mode === "join late picture" ? "eq(n,20)+" : "eq(n,0)+eq(n,20)+";
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      "color=gray:s=16x16:r=10:d=8,drawbox=color=black:t=fill:enable='lt(t,3)',drawbox=color=white:t=fill:enable='gte(t,5.8)'",
      "-f",
      "lavfi",
      "-i",
      "aevalsrc=if(gte(t\\,5.8)\\,0.8\\,0):s=8000:d=8",
      "-vf",
      `select='${start}eq(n,39)+gte(n,58)'`,
      ...(mode === "join late audio" ? ["-af", "atrim=start=3.9"] : []),
      "-fps_mode",
      "passthrough",
      "-c:v",
      "ffv1",
      "-c:a",
      "pcm_s16le",
      input,
    ]);
    const cuts = [{ startMs: opening ? 0 : 1000, endMs: 3000, excluded: true }];
    const src = { durationMs: 8000, width: 16, height: 16, url: "/src.webm" };
    if (mode.startsWith("export"))
      await exportMp4(
        { ...src, id: "demo", videoUrl: src.url },
        JSON.stringify({ trims: cuts }),
      );
    else await exportConcat([{ ...src, cuts: late ? [] : cuts }, src]);
    const call = execute.mock.calls[execute.mock.calls.length - 1];
    assert.isDefined(call);
    const [args] = call;
    const output = join(dir, "encoded.mp4");
    await runFfmpeg(
      args.map((arg) =>
        arg.endsWith(".webm") ? input : arg.endsWith(".mp4") ? output : arg,
      ),
    );
    // Check actual presentation timestamps before sampling. The fps filter
    // alone could fill a missing opening frame and mask a late start.
    const first = join(dir, "first.gray");
    await runFfmpeg([
      "-copyts",
      "-i",
      output,
      "-vf",
      "select='eq(n,0)*eq(pts,0)',scale=1:1",
      "-fps_mode",
      "passthrough",
      "-pix_fmt",
      "gray",
      "-f",
      "rawvideo",
      first,

      "-vf",
      "fps=10:start_time=0,scale=1:1",
      "-pix_fmt",
      "gray",
      "-f",
      "rawvideo",
      picture,
      "-f",
      "s16le",
      sound,
    ]);
    const frames = await readFile(picture),
      samples = await readFile(sound);
    const firstFrame = await readFile(first);
    expect(firstFrame.length).toBe(1);
    // The first picture is gray after a cut and black for a whole source.
    // Only this picture moves forward, keeping the later change in sync.
    const boundary = opening || late ? 0 : 10;
    const pixel = frames[boundary];
    assert.isDefined(pixel, `Missing opening picture at frame ${boundary}`);
    const expectedPixel = late ? 0 : 128;
    expect(Math.abs(pixel - expectedPixel)).toBeLessThan(38);
    const expected = late ? 5.8 : opening ? 2.8 : 3.8;
    const onset = {
      picture: frames.findIndex((v) => v > 230) / 10,
      sound:
        new Int16Array(
          samples.buffer,
          samples.byteOffset,
          samples.length / 2,
        ).findIndex((v) => Math.abs(v) > 8000) / 8000,
    };
    expect(onset.picture).toBe(expected);
    expect(onset.sound).toBeCloseTo(expected, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

async function renderAfterCuts(mode: "trim" | "silent join" | "mixed join") {
  vi.stubGlobal("window", {});
  const dir = await mkdtemp(join(tmpdir(), "clips-tracks-"));
  try {
    const video = join(dir, "silent.mp4");
    const tone = join(dir, "tone.mp4");
    const output = join(dir, "out.mp4");
    await runFfmpeg(["-f", "lavfi", "-i", "color=s=16x16:r=10:d=4", video]);
    const cuts = [{ startMs: 1000, endMs: 3000, excluded: true }];
    const src = {
      url: "/silent.mp4",
      format: "mp4" as const,
      width: 16,
      height: 16,
      durationMs: 4000,
      cuts,
    };
    const mixed = mode === "mixed join";
    if (mixed)
      await runFfmpeg([
        "-i",
        video,
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:duration=4",
        "-c:v",
        "copy",
        tone,
      ]);
    silent.add("input.mp4");
    silent.add("src0.mp4");
    if (!mixed) silent.add("src1.mp4");
    let hasAudio: boolean | undefined;
    if (mode === "trim") {
      await exportMp4(
        {
          id: "one",
          videoUrl: src.url,
          videoFormat: src.format,
          durationMs: 4000,
        },
        JSON.stringify({ trims: cuts }),
      );
    } else {
      const result = await exportConcat([
        src,
        { ...src, url: mixed ? "/tone.mp4" : src.url },
      ]);
      hasAudio = result.hasAudio;
    }
    const call = execute.mock.calls[execute.mock.calls.length - 1];
    assert.isDefined(call);
    const files: Record<string, string> = {
      "input.mp4": video,
      "src0.mp4": video,
      "src1.mp4": mixed ? tone : video,
      "output.mp4": output,
      "stitched.mp4": output,
    };
    await runFfmpeg(call[0].map((arg) => files[arg] ?? arg));
    const audio = await probeHasAudioStream(await readFile(output), "mp4");
    if (!mixed) return { hasAudio, audio };
    const raw = join(dir, "samples.raw");
    await runFfmpeg([
      "-i",
      output,
      "-ac",
      "1",
      "-ar",
      "8000",
      "-f",
      "s16le",
      raw,
    ]);
    const bytes = await readFile(raw);
    const samples = new Int16Array(
      bytes.buffer,
      bytes.byteOffset,
      bytes.length / 2,
    );
    return { hasAudio, audio, samples };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

it("exports trimmed video without a sound track", async () => {
  expect((await renderAfterCuts("trim")).audio).toBe(false);
});

it("reports a video-only join as silent", async () => {
  expect(await renderAfterCuts("silent join")).toMatchObject({
    hasAudio: false,
    audio: false,
  });
});

it("keeps the tone aligned after both sides of a mixed join are cut", async () => {
  const { hasAudio, audio, samples } = await renderAfterCuts("mixed join");
  expect(hasAudio).toBe(true);
  expect(audio).toBe(true);
  assert.isDefined(samples);
  expect(
    samples.findIndex((sample) => Math.abs(sample) > 500) / 8000,
  ).toBeCloseTo(2, 1);
  expect(samples.length / 8000).toBeCloseTo(4, 1);
});
