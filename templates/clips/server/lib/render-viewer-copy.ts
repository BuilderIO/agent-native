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
  // Shift by elapsed cut time, independent of when the next frame arrives.
  // A single timeline also avoids concat guessing each sparse part's duration.
  let duration = 0;
  const keep: string[] = [];
  const offsets: string[] = [];
  for (const [i, r] of ranges.entries()) {
    keep.push(`gte(t,${r.startMs / 1000})*lt(t,${r.endMs / 1000})`);
    const gap = r.startMs - (ranges[i - 1]?.endMs ?? 0);
    if (gap) offsets.push(`${gap * 1000}*gte(PTS,${r.startMs * 1000})`);
    duration += r.endMs - r.startMs;
  }
  // Supply a neutral canvas until the first frame and hold the most recent
  // frame across gaps. Only add a tail sample for a sparse ending.
  const tail = Math.max(1, duration * 1000 - 1000);
  const filters = [
    `[0:v:0]select='${keep.join("+")}',settb=AVTB,setpts='PTS-(${offsets.join("+") || "0"})',split[real][hold]`,
    `[0:v:0]trim=end_frame=1,drawbox=c=gray:t=fill,loop=loop=1:size=1:start=0,settb=AVTB,setpts=N*${tail}[blank]`,
    `[real][blank]interleave=nb_inputs=2:duration=longest,select='isnan(prev_selected_t)+gt(t-prev_selected_t,if(eq(pts,${tail}),0.15,0))'[clock]`,
    "[clock][hold]overlay=eof_action=repeat:repeatlast=1[v]",
  ];
  if (audio) {
    // Fill missing samples with silence before cutting, including late starts.
    const labels = ranges.map((_, i) => `[s${i}]`).join("");
    filters.push(
      `[0:a:0]aresample=async=1:first_pts=0:min_hard_comp=0.001,apad=whole_dur=${durationMs / 1000},asplit=${ranges.length}${labels}`,
    );
    for (const [i, r] of ranges.entries()) {
      const start = r.startMs / 1000;
      filters.push(
        `[s${i}]atrim=start=${start}:end=${r.endMs / 1000},asetpts=PTS-${start}/TB[a${i}]`,
      );
    }
    filters.push(
      `${ranges.map((_, i) => `[a${i}]`).join("")}concat=n=${ranges.length}:v=0:a=1[a]`,
    );
  }
  return { graph: filters.join(";"), duration };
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
              // A filter graph can lose its nominal rate. Keep the source
              // timestamps instead of filling the gaps with duplicate frames.
              "-fps_mode",
              "passthrough",
              "-enc_time_base:v",
              "1:90000",
              // FFmpeg 6 can mux the last VFR packet with zero duration,
              // which makes the MP4 decoder skip that frame.
              "-bsf:v",
              "setts=pts=PTS:dts=DTS:duration=max(DURATION\\,3000)",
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
