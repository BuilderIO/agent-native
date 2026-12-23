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
    media.load.mockResolvedValue({ path: src, cleanup: vi.fn() });
    media.upload.mockImplementation(
      async ({ data, mimeType }: { data: Buffer; mimeType: string }) => {
        const url = join(dir, "saved." + mimeType.split("/")[1]);
        await writeFile(url, data);
        return { url };
      },
    );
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
