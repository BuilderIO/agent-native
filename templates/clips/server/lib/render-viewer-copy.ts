import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { noteExternalWrite } from "@agent-native/core/action";

import { getKeptRanges, parseEdits } from "../../app/lib/timestamp-mapping.js";
import {
  loadRecordingMediaFile,
  reserveViewerOutput,
  type PublicAgentRecording,
} from "./public-agent-context.js";
import { uploadRecordingMedia } from "./upload-recording-media.js";
import { probeMediaDurationMsFromFile } from "./video-frame.js";
import { runFfmpeg, withRemuxSlot } from "./video-remux.js";

export function viewerGraph(
  editsJson: string,
  durationMs: number,
  audio: boolean,
) {
  const ranges = getKeptRanges(durationMs, parseEdits(editsJson))
    .map((r) => ({ ...r, endMs: Math.min(durationMs, r.endMs) }))
    .filter((r) => r.endMs > r.startMs);
  if (!ranges.length || ranges.length > 128)
    throw new Error("Unsupported number of kept intervals");
  const filters: string[] = [];
  const inputs: string[] = [];
  for (const [i, r] of ranges.entries()) {
    const interval = `start=${r.startMs / 1000}:end=${r.endMs / 1000}`;
    filters.push(`[0:v:0]trim=${interval},setpts=PTS-STARTPTS[v${i}]`);
    inputs.push(`[v${i}]`);
    if (audio) {
      filters.push(`[0:a:0]atrim=${interval},asetpts=PTS-STARTPTS[a${i}]`);
      inputs.push(`[a${i}]`);
    }
  }
  filters.push(
    `${inputs.join("")}concat=n=${ranges.length}:v=1:a=${audio ? 1 : 0}[v]${audio ? "[a]" : ""}`,
  );
  return {
    graph: filters.join(";"),
    duration: ranges.reduce((n, r) => n + r.endMs - r.startMs, 0),
  };
}

export async function renderViewerCopy(
  rec: PublicAgentRecording,
  uploaded: string[],
) {
  if (rec.videoSizeBytes > 250 * 1024 * 1024 || rec.durationMs > 30 * 60_000)
    throw new Error("Recording exceeds viewer render limits");
  noteExternalWrite("local-disk");
  const release = await reserveViewerOutput();
  try {
    const dir = await mkdtemp(join(tmpdir(), "clips-viewer-"));
    const path = join(dir, "viewer.mp4"),
      poster = join(dir, "poster.jpg"),
      animation = join(dir, "animation.gif");
    try {
      await withRemuxSlot(async () => {
        const source = await loadRecordingMediaFile(rec, { render: true });
        try {
          const { graph, duration } = viewerGraph(
            rec.editsJson,
            rec.durationMs,
            rec.hasAudio,
          );
          const script = join(dir, "cuts.txt");
          noteExternalWrite("local-disk");
          await writeFile(script, graph);
          await runFfmpeg(
            [
              "-nostdin",
              "-protocol_whitelist",
              "file,pipe",
              "-i",
              source.path,
              "-filter_complex_script",
              script,
              "-map",
              "[v]",
              ...(rec.hasAudio ? ["-map", "[a]", "-c:a", "aac"] : []),
              "-map_metadata",
              "-1",
              "-map_chapters",
              "-1",
              "-c:v",
              "libx264",
              // A concat graph can lose its nominal rate. Keep the source
              // timestamps instead of filling the gaps with duplicate frames.
              "-fps_mode",
              "passthrough",
              "-enc_time_base:v",
              "1:90000",
              "-preset",
              "veryfast",
              "-threads",
              "2",
              "-pix_fmt",
              "yuv420p",
              "-movflags",
              "+faststart",
              "-fs",
              "167772160",
              path,
            ],
            { timeoutMs: 10 * 60 * 1000, label: "viewer copy" },
          );
          const actual = await probeMediaDurationMsFromFile(path);
          if (
            actual === null ||
            Math.abs(actual - duration) > 500 ||
            (await stat(path)).size >= 160 * 1024 * 1024
          )
            throw new Error("Incomplete viewer copy");
          await runFfmpeg(
            [
              "-nostdin",
              "-i",
              path,
              "-frames:v",
              "1",
              "-vf",
              "scale='min(960,iw)':-2",
              "-fs",
              "4194304",
              poster,
              "-t",
              "3",
              "-vf",
              "fps=6,scale='min(360,iw)':-2",
              "-fs",
              "8388608",
              animation,
            ],
            { timeoutMs: 60_000, label: "viewer thumbnails" },
          );
          if (
            (await stat(poster)).size >= 4 * 1024 * 1024 ||
            (await stat(animation)).size >= 8 * 1024 * 1024
          )
            throw new Error("Incomplete viewer thumbnails");
        } finally {
          await source.cleanup();
        }
      });
      async function upload(file: string, mimeType: string) {
        const result = await uploadRecordingMedia({
          recordingId: rec.id,
          ownerEmail: rec.ownerEmail,
          data: await readFile(file),
          filename: file,
          mimeType,
          stableUrl: true,
          recordAsset: false,
        });
        if (
          !result?.url ||
          [rec.videoUrl, rec.thumbnailUrl, rec.animatedThumbnailUrl].includes(
            result.url,
          )
        )
          throw new Error("Viewer copy needs separate storage");
        uploaded.push(result.url);
        return result.url;
      }
      return {
        video: await upload(path, "video/mp4"),
        poster: await upload(poster, "image/jpeg"),
        animation: await upload(animation, "image/gif"),
      };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  } finally {
    release();
  }
}
