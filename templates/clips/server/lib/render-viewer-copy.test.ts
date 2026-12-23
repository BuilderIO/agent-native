import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { expect, it, vi } from "vitest";

import { renderViewerCopy, viewerGraph } from "./render-viewer-copy.js";
import { runFfmpeg } from "./video-remux.js";

const media = vi.hoisted(() => ({ load: vi.fn(), upload: vi.fn() }));
vi.mock("./public-agent-context.js", () => ({
  reserveViewerOutput: async () => vi.fn(),
  loadRecordingMediaFile: media.load,
}));
vi.mock("./upload-recording-media.js", () => ({
  uploadRecordingMedia: media.upload,
}));
function saveLocally(dir: string, src: string) {
  media.load.mockResolvedValue({ path: src, cleanup: vi.fn() });
  media.upload.mockImplementation(
    async ({ data, mimeType }: { data: Buffer; mimeType: string }) => {
      const url = join(dir, "saved." + mimeType.split("/")[1]);
      await writeFile(url, data);
      return { url };
    },
  );
}
const edits = JSON.stringify({
  trims: [{ startMs: 1000, endMs: 2000, excluded: true }],
});
it("keeps video-only sources video-only and refuses a completely cut recording", () => {
  expect(viewerGraph(edits, 3000, false).graph).not.toContain("atrim");
  expect(() =>
    viewerGraph(
      JSON.stringify({ trims: [{ startMs: 0, endMs: 3000, excluded: true }] }),
      3000,
      true,
    ),
  ).toThrow();
});
it("removes a white frame sequence and tone between black silent intervals", async () => {
  const dir = await mkdtemp(join(tmpdir(), "viewer-test-"));
  try {
    const { graph } = viewerGraph(edits, 3000, true);
    const src = join(dir, "source.mkv"),
      pixels = join(dir, "frames.raw"),
      sound = join(dir, "sound.raw");
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      "color=black:s=16x16:r=10:d=3,drawbox=color=white:t=fill:enable='gte(t,1)*lt(t,2)'",
      "-f",
      "lavfi",
      "-i",
      "aevalsrc=if(between(t\\,1\\,1.999)\\,0.8\\,0):s=8000:d=3",
      "-c:v",
      "ffv1",
      "-c:a",
      "pcm_s16le",
      src,
    ]);
    await runFfmpeg([
      "-i",
      src,
      "-filter_complex",
      graph,
      "-map",
      "[v]",
      "-fps_mode",
      "passthrough",
      "-pix_fmt",
      "gray",
      "-f",
      "rawvideo",
      pixels,
      "-map",
      "[a]",
      "-f",
      "s16le",
      sound,
    ]);
    saveLocally(dir, src);
    const saved = await renderViewerCopy(
      {
        id: "demo",
        editsJson: edits,
        durationMs: 3000,
        hasAudio: true,
        videoUrl: src,
      } as Parameters<typeof renderViewerCopy>[0],
      [],
    );
    for (const file of Object.values(saved)) {
      const decoded = file + ".pixels";
      await runFfmpeg([
        "-i",
        file,
        "-fps_mode",
        "passthrough",
        "-pix_fmt",
        "gray",
        "-f",
        "rawvideo",
        decoded,
      ]);
      const bytes = await readFile(decoded);
      expect(bytes.length).toBeGreaterThan(0);
      expect(bytes.every((pixel) => pixel < 10)).toBe(true);
    }
    expect((await stat(saved.video + ".pixels")).size).toBe(20 * 16 * 16);
    await runFfmpeg(["-i", saved.video, "-f", "s16le", sound + ".aac.raw"]);
    const decodedAudio = await readFile(sound + ".aac.raw");
    expect(decodedAudio.length).toBeGreaterThan(0);
    expect(decodedAudio.every((sample) => sample === 0)).toBe(true);
    const frames = await readFile(pixels),
      samples = await readFile(sound);
    expect(frames.length).toBe(20 * 16 * 16);
    expect(frames.every((v) => v < 5)).toBe(true);
    expect(samples.length).toBe(2 * 8000 * 2);
    expect(samples.every((v) => v === 0)).toBe(true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it.each([
  { durationMs: 30 * 60_000 + 1 },
  { videoSizeBytes: 250 * 1024 * 1024 + 1 },
])("checks the worker budget before downloading %o", async (limits) => {
  media.load.mockClear();
  await expect(
    renderViewerCopy(
      { durationMs: 0, videoSizeBytes: 0, ...limits } as Parameters<
        typeof renderViewerCopy
      >[0],
      [],
    ),
  ).rejects.toThrow("exceeds viewer render limits");
  expect(media.load).not.toHaveBeenCalled();
});

it.each([
  { first: "eq(n,0)+", sound: "atrim=start=3.9", name: "late sound" },
  {
    first: "",
    sound: "aselect='lt(t,1)+gte(t,3.9)'",
    name: "an empty first interval and a sound gap",
  },
])("keeps a sparse picture aligned with $name", async ({ first, sound }) => {
  const dir = await mkdtemp(join(tmpdir(), "clips-sync-"));
  try {
    const input = join(dir, "sparse.mkv");
    const video = join(dir, "sample.gray");
    const audio = join(dir, "sample.pcm");
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      `color=gray:s=16x16:r=10:d=8,drawbox=color=black:t=fill:enable='between(t,1,2.9)',drawbox=color=white:t=fill:enable='gte(t,3.9)'`,
      "-f",
      "lavfi",
      "-i",
      `aevalsrc=if(gte(t\\,3.9)\\,0.8\\,0):s=8000:d=8`,
      "-vf",
      `select='${first}eq(n,20)+eq(n,39)+gte(n,58)'`,
      "-af",
      `asetnsamples=n=800,${sound}`,
      "-fps_mode",
      "passthrough",
      "-c:v",
      "ffv1",
      "-c:a",
      "pcm_s16le",
      input,
    ]);
    const { graph } = viewerGraph(
      JSON.stringify({
        trims: [{ startMs: 1000, endMs: 3000, excluded: true }],
      }),
      8000,
      true,
    );
    await runFfmpeg([
      "-i",
      input,
      "-filter_complex",
      graph + ";[v]fps=10:round=near,scale=1:1[sampled]",
      "-map",
      "[sampled]",
      "-pix_fmt",
      "gray",
      "-f",
      "rawvideo",
      video,
      "-map",
      "[a]",
      "-f",
      "s16le",
      audio,
    ]);
    const frames = await readFile(video),
      samples = await readFile(audio);
    expect(frames.findIndex((v) => v > 230)).toBe(19);
    expect(frames.subarray(0, 19).every((v) => v > 30 && v < 200)).toBe(true);
    expect(samples.findIndex((v) => v !== 0) / 16000).toBeCloseTo(1.9, 3);
    expect(samples.length).toBe(6 * 16000);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it("holds the last picture through a final interval without frames", async () => {
  const dir = await mkdtemp(join(tmpdir(), "clips-tail-"));
  try {
    const input = join(dir, "still.mkv");
    const pixels = join(dir, "still.gray");
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      "color=white:s=16x16:r=10:d=3,drawbox=color=black:t=fill:enable='gte(t,1)'",
      "-vf",
      "select='eq(n,0)+eq(n,15)'",
      "-fps_mode",
      "passthrough",
      "-c:v",
      "ffv1",
      input,
    ]);
    saveLocally(dir, input);
    const saved = await renderViewerCopy(
      {
        id: "still",
        editsJson: edits,
        durationMs: 3000,
        hasAudio: false,
        videoUrl: input,
      } as Parameters<typeof renderViewerCopy>[0],
      [],
    );
    await runFfmpeg([
      "-i",
      saved.video,
      "-vf",
      "fps=10,scale=1:1",
      "-pix_fmt",
      "gray",
      "-f",
      "rawvideo",
      pixels,
    ]);
    const frames = await readFile(pixels);
    expect(frames.length).toBeGreaterThanOrEqual(19);
    expect(frames.every((v) => v > 230)).toBe(true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it("keeps a continuous tone smooth with 5 ms of packet jitter", async () => {
  const dir = await mkdtemp(join(tmpdir(), "clips-jitter-"));
  try {
    const source = join(dir, "tone.webm"),
      input = join(dir, "jitter.webm"),
      audio = join(dir, "tone.pcm");
    await runFfmpeg([
      "-f",
      "lavfi",
      "-i",
      "color=gray:s=16x16:r=10:d=3",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=48000:duration=3",
      "-c:v",
      "libvpx",
      "-c:a",
      "libopus",
      source,
    ]);
    await runFfmpeg([
      "-i",
      source,
      "-c",
      "copy",
      "-bsf:a",
      "setts=ts='TS+5*(mod(N\\,3)-1)'",
      input,
    ]);
    await runFfmpeg([
      "-i",
      input,
      "-filter_complex",
      viewerGraph(edits, 3000, true).graph + ";[v]nullsink",
      "-map",
      "[a]",
      "-f",
      "s16le",
      audio,
    ]);
    const bytes = await readFile(audio);
    const samples = new Int16Array(
      bytes.buffer,
      bytes.byteOffset,
      bytes.length / 2,
    );
    expect(samples.length).toBe(96000);
    // Ignore encoder edges and the edit itself. A 440 Hz sine at 48 kHz
    // changes by about 236 per sample and crosses zero every 55 samples.
    let maxStep = 0,
      quiet = 0,
      longestQuiet = 0;
    let previous = 0;
    for (const [i, sample] of samples.entries()) {
      const step = Math.abs(sample - previous);
      previous = sample;
      const position = i % 48000;
      if (position < 2400 || position >= 45600) {
        quiet = 0;
        continue;
      }
      maxStep = Math.max(maxStep, step);
      quiet = Math.abs(sample) < 100 ? quiet + 1 : 0;
      longestQuiet = Math.max(longestQuiet, quiet);
    }
    expect(maxStep).toBeLessThan(600);
    expect(longestQuiet).toBeLessThan(5);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
