import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, assert, expect, it, vi } from "vitest";

import { resolveFfmpegCommand, runFfmpeg } from "../../server/lib/video-remux";
import { exportMp4, exportConcat, resetFfmpegInstance } from "./ffmpeg-export";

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
  const call = execute.mock.calls.find(([args]) =>
    args.includes("-filter_complex"),
  );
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

function runRealFfmpeg(args: string[]): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(resolveFfmpegCommand(), args, {
      stdio: ["ignore", "ignore", "ignore"],
    });
    child.on("error", () => resolve(1));
    child.on("close", (code) => resolve(code ?? 1));
  });
}

/** Runs captured ffmpeg args for real, swapping wasm file names for paths. */
function realExec(replacements: Record<string, string>) {
  return async (args: string[]): Promise<number> => {
    const mapped = args.map((arg) => replacements[arg] ?? arg);
    if (!mapped.includes("-y")) mapped.unshift("-y");
    return runRealFfmpeg(mapped);
  };
}

async function streamReadable(
  file: string,
  selector: string,
  scratch: string,
): Promise<boolean> {
  const exit = await runRealFfmpeg([
    "-y",
    "-i",
    file,
    "-map",
    selector,
    "-t",
    "0.01",
    "-f",
    "null",
    scratch,
  ]);
  return exit === 0;
}

function encodedGraph(): { args: string[]; graph: string } {
  const call = [...execute.mock.calls]
    .reverse()
    .find(([args]) => args.includes("-filter_complex"));
  assert.isDefined(call, "Expected the encode to run");
  const [args] = call;
  return { args, graph: args[args.indexOf("-filter_complex") + 1] as string };
}

const CUTS = JSON.stringify({
  trims: [{ startMs: 1000, endMs: 3000, excluded: true }],
});

it("exports a trimmed video with no sound track as video only", async () => {
  vi.stubGlobal("window", {});
  const dir = await mkdtemp(join(tmpdir(), "clips-export-silent-"));
  try {
    const input = join(dir, "source.mkv");
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      "color=gray:s=16x16:r=10:d=4",
      "-c:v",
      "ffv1",
      input,
    ]);
    const output = join(dir, "encoded.mp4");
    execute.mockImplementation(
      realExec({
        "input.mp4": input,
        "output.mp4": output,
        "probe.null": join(dir, "probe.null"),
      }),
    );
    await exportMp4(
      {
        id: "demo",
        videoUrl: "/src.webm",
        durationMs: 4000,
        videoFormat: "mp4",
      },
      CUTS,
    );
    const { args, graph } = encodedGraph();
    expect(graph).not.toContain("[0:a]");
    expect(graph).toContain("concat=n=2:v=1:a=0");
    expect(args).not.toContain("[outa]");
    expect(
      await streamReadable(output, "0:v:0", join(dir, "check-v.out")),
    ).toBe(true);
    expect(
      await streamReadable(output, "0:a:0", join(dir, "check-a.out")),
    ).toBe(false);
  } finally {
    execute.mockImplementation(async () => 0);
    await rm(dir, { recursive: true, force: true });
  }
}, 60_000);

it("keeps the sound track when exporting a trimmed video that has one", async () => {
  vi.stubGlobal("window", {});
  const dir = await mkdtemp(join(tmpdir(), "clips-export-sound-"));
  try {
    const input = join(dir, "source.mkv");
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      "color=gray:s=16x16:r=10:d=4",
      "-f",
      "lavfi",
      "-i",
      "aevalsrc=0.5*sin(2*PI*440*t):s=8000:d=4",
      "-c:v",
      "ffv1",
      "-c:a",
      "pcm_s16le",
      input,
    ]);
    const output = join(dir, "encoded.mp4");
    execute.mockImplementation(
      realExec({
        "input.mp4": input,
        "output.mp4": output,
        "probe.null": join(dir, "probe.null"),
      }),
    );
    await exportMp4(
      {
        id: "demo",
        videoUrl: "/src.webm",
        durationMs: 4000,
        videoFormat: "mp4",
      },
      CUTS,
    );
    const { args, graph } = encodedGraph();
    expect(graph).toContain("[0:a]");
    expect(graph).toContain("concat=n=2:v=1:a=1");
    expect(args).toContain("[outa]");
    expect(
      await streamReadable(output, "0:v:0", join(dir, "check-v.out")),
    ).toBe(true);
    expect(
      await streamReadable(output, "0:a:0", join(dir, "check-a.out")),
    ).toBe(true);
  } finally {
    execute.mockImplementation(async () => 0);
    await rm(dir, { recursive: true, force: true });
  }
}, 60_000);

it("joins silent sources without asking the graph for audio", async () => {
  vi.stubGlobal("window", {});
  const dir = await mkdtemp(join(tmpdir(), "clips-join-silent-"));
  try {
    const input = join(dir, "source.mkv");
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      "color=gray:s=16x16:r=10:d=4",
      "-c:v",
      "ffv1",
      input,
    ]);
    const output = join(dir, "stitched.mp4");
    execute.mockImplementation(
      realExec({
        "src0.webm": input,
        "src1.webm": input,
        "stitched.mp4": output,
        "probe.null": join(dir, "probe.null"),
      }),
    );
    await exportConcat([
      {
        url: "/one.webm",
        width: 16,
        height: 16,
        durationMs: 4000,
        cuts: [{ startMs: 1000, endMs: 3000 }],
      },
      { url: "/two.webm", width: 16, height: 16, durationMs: 4000 },
    ]);
    const { args, graph } = encodedGraph();
    expect(graph).not.toContain("[0:a]");
    expect(graph).not.toContain("[1:a]");
    expect(graph).toContain("concat=n=3:v=1:a=0");
    expect(args).not.toContain("[outa]");
    expect(
      await streamReadable(output, "0:v:0", join(dir, "check-v.out")),
    ).toBe(true);
    expect(
      await streamReadable(output, "0:a:0", join(dir, "check-a.out")),
    ).toBe(false);
  } finally {
    execute.mockImplementation(async () => 0);
    await rm(dir, { recursive: true, force: true });
  }
}, 60_000);
