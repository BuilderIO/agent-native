import type { FFmpeg } from "@ffmpeg/ffmpeg";

import {
  DEFAULT_EDITS,
  effectiveDuration,
  getKeptRanges,
  parseEdits,
  type CutRange,
  type EditsJson,
  type KeptRange,
} from "./timestamp-mapping";

export interface ExportProgress {
  progress: number | null;
  stage: "loading-ffmpeg" | "preparing" | "encoding" | "finalizing";
  message?: string;
}

export interface ExportRecording {
  id: string;
  videoUrl: string | null;
  durationMs: number;
  videoFormat?: "webm" | "mp4";
  title?: string;
}

export interface ExportResult {
  blob: Blob;
  durationMs: number;
  filename: string;
}

export interface ConcatSource {
  url: string;
  format?: "webm" | "mp4";
  width?: number;
  height?: number;
  /** The stored media's length; what the cuts are measured against. */
  durationMs: number;
  /** The recording's persisted cuts, in original media time. */
  cuts?: CutRange[];
}

export interface ConcatExportResult {
  hasAudio: boolean;
  blob: Blob;
  width: number;
  height: number;
  /** Length of the combined video, after every source's cuts. */
  durationMs: number;
}

export const LONG_EXPORT_THRESHOLD_MS = 10 * 60 * 1000;
const FFMPEG_LOAD_TIMEOUT_MS = 60_000;
const FFMPEG_INPUT_TIMEOUT_MS = 120_000;
const FFMPEG_EXEC_TIMEOUT_MS = 15 * 60 * 1000;
// Single-threaded wasm re-encodes well under real time; budget a multiple of
// the output length so a long stitch is not cut off at the fixed floor.
const FFMPEG_EXEC_BUDGET_PER_MEDIA_MS = 3;

export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string,
  onTimeout?: () => void,
): Promise<T> {
  let timeout: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        onTimeout?.();
        const error = new Error(message);
        error.name = "ExportTimeoutError";
        reject(error);
      }, timeoutMs);
    }),
  ]).finally(() => clearTimeout(timeout));
}

let coreURLs: Promise<[string, string]> | undefined;
let ffmpegInstancePromise: Promise<FFmpeg> | null = null;
let ffmpegLogListeners: Array<(msg: string) => void> = [];

// Each MP4 job owns its worker and virtual filesystem. Only the immutable
// core assets are shared, so terminating a job cannot interrupt another one.
async function createFfmpeg(
  onLog?: (message: string) => void,
): Promise<FFmpeg> {
  if (typeof window === "undefined") {
    throw new Error("ffmpeg.wasm is only available in the browser");
  }
  const [{ FFmpeg }, util] = await Promise.all([
    import("@ffmpeg/ffmpeg"),
    import("@ffmpeg/util"),
  ]);
  const ffmpeg = new FFmpeg();
  if (onLog) ffmpeg.on("log", ({ message }) => onLog(message));
  const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm";
  const assets = (coreURLs ??= Promise.all([
    util.toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
    util.toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
  ]));
  const timeoutMessage =
    "Loading the video encoder timed out. Check your connection and try again.";
  try {
    const [coreURL, wasmURL] = await withTimeout(
      assets,
      FFMPEG_LOAD_TIMEOUT_MS,
      timeoutMessage,
    );
    await withTimeout(
      ffmpeg.load({ coreURL, wasmURL }),
      FFMPEG_LOAD_TIMEOUT_MS,
      timeoutMessage,
    );
    return ffmpeg;
  } catch (error) {
    if (coreURLs === assets) coreURLs = undefined;
    ffmpeg.terminate();
    throw error;
  }
}

export async function loadFfmpeg(
  onLog?: (msg: string) => void,
): Promise<FFmpeg> {
  if (!ffmpegInstancePromise) {
    ffmpegInstancePromise = createFfmpeg((message) => {
      for (const listener of ffmpegLogListeners) {
        try {
          listener(message);
        } catch (error) {
          console.warn("FFmpeg log listener failed", error);
        }
      }
    }).catch((err) => {
      ffmpegInstancePromise = null;
      throw err;
    });
  }

  if (onLog && !ffmpegLogListeners.includes(onLog)) {
    ffmpegLogListeners.push(onLog);
  }

  try {
    return await ffmpegInstancePromise;
  } catch (error) {
    if (onLog) removeFfmpegLogListener(onLog);
    throw error;
  }
}

export function removeFfmpegLogListener(listener: (msg: string) => void): void {
  ffmpegLogListeners = ffmpegLogListeners.filter((l) => l !== listener);
}

export function resetFfmpegInstance(): void {
  ffmpegInstancePromise = null;
  ffmpegLogListeners = [];
}

// Both tracks share the interval boundary, even if the first frame or
// sample arrives later. Fill audio gaps so concat preserves that silence.
function intervalFilters(range: KeptRange | null) {
  const sync = "aresample=async=1:first_pts=0:min_hard_comp=0.05";
  const start = (range?.startMs ?? 0) / 1000;
  // Show this piece's own opening picture immediately. Preserve the source
  // timing of every later frame, including when a whole track starts late.
  const clock = `settb=AVTB,setpts='if(eq(N,0),0,PTS-${start}/TB)'`;
  if (!range) return { video: clock, audio: sync };
  const end = range.endMs / 1000;
  const bounds = `start=${start}:end=${end}`;
  return {
    video: `trim=${bounds},${clock}`,
    audio: `${sync},apad=whole_dur=${end},atrim=${bounds},asetpts=PTS-${start}/TB`,
  };
}

export async function exportMp4(
  recording: ExportRecording,
  editsJsonRaw: EditsJson | string | null | undefined,
  onProgress?: (p: ExportProgress) => void,
): Promise<ExportResult> {
  if (!recording.videoUrl) {
    throw new Error("Recording has no videoUrl to export");
  }

  const edits =
    typeof editsJsonRaw === "string"
      ? parseEdits(editsJsonRaw)
      : (editsJsonRaw ?? parseEdits("{}"));

  const kept = getKeptRanges(recording.durationMs, edits);
  const effective = effectiveDuration(recording.durationMs, edits);
  const singleKept = kept.length === 1 ? kept[0] : undefined;
  const isUnedited =
    singleKept !== undefined &&
    singleKept.startMs === 0 &&
    singleKept.endMs === recording.durationMs;
  const safeTitle = (recording.title ?? `clip-${recording.id}`).replace(
    /[^a-z0-9-_]+/gi,
    "-",
  );

  // An unedited MP4 needs no WASM transcode; fetch and return it directly.
  if (isUnedited && recording.videoFormat === "mp4") {
    onProgress?.({ progress: 0, stage: "preparing" });
    const response = await fetch(recording.videoUrl, {
      credentials: "include",
    });
    if (!response.ok) {
      throw new Error(`Could not download recording (${response.status})`);
    }
    const bytes = await response.arrayBuffer();
    onProgress?.({ progress: 1, stage: "finalizing" });
    return {
      blob: new Blob([bytes], { type: "video/mp4" }),
      durationMs: effective,
      filename: `${safeTitle}.mp4`,
    };
  }

  onProgress?.({ progress: 0, stage: "loading-ffmpeg" });
  let lastProgress = 0;
  const onLog = (msg: string) => {
    onProgress?.({ progress: lastProgress, stage: "encoding", message: msg });
  };
  const ffmpeg = await createFfmpeg(onLog);

  const handleProgress = ({ progress }: { progress: number }) => {
    lastProgress = Math.max(0, Math.min(1, progress));
    onProgress?.({
      progress: lastProgress,
      stage: "encoding",
    });
  };
  ffmpeg.on("progress", handleProgress);
  const inputName = `input.${recording.videoFormat ?? "webm"}`;
  const outputName = "output.mp4";

  try {
    onProgress?.({ progress: 0, stage: "preparing" });

    const { fetchFile } = await import("@ffmpeg/util");
    await ffmpeg.writeFile(inputName, await fetchFile(recording.videoUrl));

    if (isUnedited) {
      const exitCode = await ffmpeg.exec([
        "-i",
        inputName,
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "22",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        outputName,
      ]);
      if (exitCode !== 0) {
        throw new Error(`ffmpeg MP4 export failed with exit code ${exitCode}`);
      }
    } else {
      const hasAudio = await hasAudioStream(ffmpeg, inputName);
      const filterParts: string[] = [];
      const concatInputs: string[] = [];
      kept.forEach((range, i) => {
        const { video, audio } = intervalFilters(range);
        filterParts.push(`[0:v]${video}[v${i}]`);
        concatInputs.push(`[v${i}]`);
        if (hasAudio) {
          filterParts.push(`[0:a]${audio}[a${i}]`);
          concatInputs.push(`[a${i}]`);
        }
      });
      const { tail, args: audioArgs } = audioConcat(hasAudio);
      filterParts.push(
        `${concatInputs.join("")}concat=n=${kept.length}:v=1${tail}`,
      );
      const filterComplex = filterParts.join(";");

      const exitCode = await ffmpeg.exec([
        "-i",
        inputName,
        "-filter_complex",
        filterComplex,
        "-map",
        "[outv]",
        "-fps_mode",
        "vfr",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "22",
        ...audioArgs,
        "-movflags",
        "+faststart",
        outputName,
      ]);
      if (exitCode !== 0) {
        throw new Error(`ffmpeg MP4 export failed with exit code ${exitCode}`);
      }
    }

    onProgress?.({ progress: 1, stage: "finalizing" });
    const data = (await ffmpeg.readFile(outputName)) as Uint8Array;
    const blob = new Blob([data as BlobPart], { type: "video/mp4" });

    return {
      blob,
      durationMs: effective,
      filename: `${safeTitle}.mp4`,
    };
  } finally {
    ffmpeg.terminate();
  }
}

export async function exportGif(
  recording: ExportRecording,
  startMs: number,
  durationMs: number,
  onProgress?: (p: ExportProgress) => void,
): Promise<Blob> {
  if (!recording.videoUrl) throw new Error("Recording has no videoUrl");

  onProgress?.({ progress: 0, stage: "loading-ffmpeg" });
  const ffmpeg = await loadFfmpeg();
  const { fetchFile } = await import("@ffmpeg/util");

  const inputName = `input.${recording.videoFormat ?? "webm"}`;
  const outputName = "thumb.gif";
  await ffmpeg.writeFile(inputName, await fetchFile(recording.videoUrl));

  const startSec = startMs / 1000;
  const durSec = Math.max(0.25, durationMs / 1000);

  const handleProgress = ({ progress }: { progress: number }) => {
    onProgress?.({ progress, stage: "encoding" });
  };
  ffmpeg.on("progress", handleProgress);

  try {
    await ffmpeg.exec([
      "-ss",
      String(startSec),
      "-t",
      String(durSec),
      "-i",
      inputName,
      "-vf",
      "fps=15,scale=320:-2:flags=lanczos",
      "-loop",
      "0",
      outputName,
    ]);
    const data = (await ffmpeg.readFile(outputName)) as Uint8Array;
    const blob = new Blob([data as BlobPart], { type: "image/gif" });
    try {
      await ffmpeg.deleteFile(inputName);
      await ffmpeg.deleteFile(outputName);
    } catch {
      // noop
    }
    return blob;
  } finally {
    ffmpeg.off("progress", handleProgress);
  }
}

/** The ranges a source keeps after its cuts, or null when it stays whole. */
function keptRangesOf(
  source: ConcatSource,
  position: number,
): KeptRange[] | null {
  if (!(Number.isFinite(source.durationMs) && source.durationMs > 0)) {
    throw new Error(`Recording ${position} has no recorded length to combine.`);
  }
  const kept = getKeptRanges(source.durationMs, {
    ...DEFAULT_EDITS,
    trims: (source.cuts ?? []).map((cut) => ({
      startMs: Math.min(cut.startMs, source.durationMs),
      endMs: Math.min(cut.endMs, source.durationMs),
      excluded: true,
    })),
  });
  if (kept.length === 0) {
    throw new Error(`Recording ${position} has nothing left after its cuts.`);
  }
  const whole =
    kept.length === 1 &&
    kept.every(
      (range) => range.startMs === 0 && range.endMs === source.durationMs,
    );
  return whole ? null : kept;
}

export async function exportConcat(
  sources: ConcatSource[],
  onProgress?: (p: ExportProgress) => void,
): Promise<ConcatExportResult> {
  if (sources.length < 2) {
    throw new Error("exportConcat needs at least 2 sources");
  }
  const keptBySource = sources.map((source, i) => keptRangesOf(source, i + 1));
  const totalDurationMs = sources.reduce(
    (sum, source, i) =>
      sum +
      (keptBySource[i] ?? [{ startMs: 0, endMs: source.durationMs }]).reduce(
        (inner, range) => inner + (range.endMs - range.startMs),
        0,
      ),
    0,
  );

  onProgress?.({ progress: 0, stage: "loading-ffmpeg" });
  const dimensions = await Promise.all(
    sources.map(async (source) => {
      if (
        Number.isFinite(source.width) &&
        source.width! > 0 &&
        Number.isFinite(source.height) &&
        source.height! > 0
      ) {
        return { width: source.width!, height: source.height! };
      }

      return new Promise<{ width: number; height: number }>(
        (resolve, reject) => {
          const video = document.createElement("video");
          let settled = false;
          const timeout = setTimeout(
            () => finish(new Error("Video metadata timed out")),
            10_000,
          );
          const finish = (error?: Error) => {
            if (settled) return;
            settled = true;
            const dimensions = {
              width: video.videoWidth,
              height: video.videoHeight,
            };
            clearTimeout(timeout);
            video.onloadedmetadata = null;
            video.onerror = null;
            video.removeAttribute("src");
            if (error) reject(error);
            else resolve(dimensions);
          };
          video.preload = "metadata";
          video.onloadedmetadata = () => {
            if (video.videoWidth > 0 && video.videoHeight > 0) finish();
            else finish(new Error("Video metadata has no dimensions"));
          };
          video.onerror = () =>
            finish(new Error("Could not read video dimensions"));
          video.src = source.url;
          video.load();
        },
      );
    }),
  );
  const targetWidth =
    Math.ceil(Math.max(...dimensions.map(({ width }) => width)) / 2) * 2;
  const targetHeight =
    Math.ceil(Math.max(...dimensions.map(({ height }) => height)) / 2) * 2;
  const ffmpeg = await createFfmpeg();
  try {
    const { fetchFile } = await import("@ffmpeg/util");
    const probedAudio: boolean[] = [];
    onProgress?.({ progress: 0, stage: "preparing" });
    for (let i = 0; i < sources.length; i++) {
      const source = sources[i] as (typeof sources)[number] | undefined;
      if (!source) throw new Error(`Missing recording ${i + 1}`);
      const name = `src${i}.${source.format ?? "webm"}`;
      await withTimeout(
        (async () => {
          const file = await fetchFile(source.url);
          await ffmpeg.writeFile(name, file);
        })(),
        FFMPEG_INPUT_TIMEOUT_MS,
        `Loading recording ${i + 1} timed out. Check the recording and try again.`,
      );
      probedAudio.push(await hasAudioStream(ffmpeg, name));
    }

    // FFmpeg measures its ratio against the first input. Prefer the output clock.
    const handleProgress = ({
      time,
      progress,
    }: {
      time?: number;
      progress?: number;
    }) => {
      const fraction =
        typeof time === "number" && Number.isFinite(time)
          ? Math.max(0, Math.min(1, time / 1000 / totalDurationMs))
          : progress;
      onProgress?.({
        progress:
          typeof fraction === "number" && fraction >= 0 && fraction <= 1
            ? fraction
            : null,
        stage: "encoding",
      });
    };
    ffmpeg.on("progress", handleProgress);

    const inputArgs = sources.flatMap((s, i) => [
      "-i",
      `src${i}.${s.format ?? "webm"}`,
    ]);
    const encodeTimeoutMs = Math.max(
      FFMPEG_EXEC_TIMEOUT_MS,
      totalDurationMs * FFMPEG_EXEC_BUDGET_PER_MEDIA_MS,
    );
    const includesAudio = probedAudio.some(Boolean);
    const normalize =
      includesAudio && probedAudio.includes(false)
        ? ",aformat=sample_rates=48000:channel_layouts=stereo"
        : "";
    const filterParts: string[] = [];
    const concatInputs: string[] = [];
    sources.forEach((source, i) => {
      for (const range of keptBySource[i] ?? [null]) {
        const piece = concatInputs.length;
        const { video, audio } = intervalFilters(range);
        filterParts.push(
          `[${i}:v]${video},scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=decrease,pad=${targetWidth}:${targetHeight}:(ow-iw)/2:(oh-ih)/2,setsar=1[v${piece}]`,
        );
        if (includesAudio) {
          const duration = range
            ? range.endMs - range.startMs
            : source.durationMs;
          const track = probedAudio[i]
            ? `[${i}:a]${audio}${normalize}`
            : `anullsrc=r=48000:cl=stereo,atrim=duration=${duration / 1000}`;
          filterParts.push(`${track}[a${piece}]`);
          concatInputs.push(`[v${piece}][a${piece}]`);
        } else {
          concatInputs.push(`[v${piece}]`);
        }
      }
    });
    const { tail, args: audioArgs } = audioConcat(includesAudio);
    filterParts.push(
      `${concatInputs.join("")}concat=n=${concatInputs.length}:v=1${tail}`,
    );
    const outputArgs = [
      ...inputArgs,
      "-filter_complex",
      filterParts.join(";"),
      "-map",
      "[outv]",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "22",
      "-fps_mode",
      "vfr",
      ...audioArgs,
      "-movflags",
      "+faststart",
      "stitched.mp4",
    ];
    const exitCode = await withTimeout(
      ffmpeg.exec(outputArgs),
      encodeTimeoutMs,
      "Combining recordings timed out. Try shorter recordings or try again.",
    );
    if (exitCode !== 0) {
      throw new Error(`Could not combine recordings (ffmpeg exit ${exitCode})`);
    }

    onProgress?.({ progress: 1, stage: "finalizing" });
    const data = (await ffmpeg.readFile("stitched.mp4")) as Uint8Array;
    const blob = new Blob([data as BlobPart], { type: "video/mp4" });
    return {
      blob,
      hasAudio: includesAudio,
      width: targetWidth,
      height: targetHeight,
      durationMs: totalDurationMs,
    };
  } finally {
    ffmpeg.terminate();
  }
}

// Imports can have stale audio flags. Inspect the container before building
// the graph, without trying to decode or discarding an unsupported track.
async function hasAudioStream(ffmpeg: FFmpeg, input: string): Promise<boolean> {
  const report = input + ".json";
  // The wasm ffprobe status is -1 even on success. Its JSON distinguishes
  // an unreadable input from a valid file containing only video.
  await withTimeout(
    ffmpeg.ffprobe([
      "-v",
      "error",
      "-show_error",
      "-show_entries",
      "stream=codec_type",
      "-of",
      "json",
      input,
      "-o",
      report,
    ]),
    FFMPEG_INPUT_TIMEOUT_MS,
    "Exporting this recording timed out. Try again.",
  );
  const json = await ffmpeg.readFile(report, "utf8");
  if (typeof json !== "string") throw new Error("Invalid ffprobe output");
  const {
    streams,
    error,
  }: { streams?: { codec_type: string }[]; error?: { string: string } } =
    JSON.parse(json);
  if (error) throw new Error(error.string);
  if (!streams?.some((stream) => stream.codec_type === "video"))
    throw new Error("No video stream found");
  return streams.some((stream) => stream.codec_type === "audio");
}

/** The concat tail and, when sound survives, the output arguments for it. */
function audioConcat(hasAudio: boolean): { tail: string; args: string[] } {
  return hasAudio
    ? {
        tail: ":a=1[outv][outa]",
        args: ["-map", "[outa]", "-c:a", "aac", "-b:a", "128k"],
      }
    : { tail: ":a=0[outv]", args: [] };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
}
