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
  hasAudio?: boolean;
  width?: number;
  height?: number;
  /** The stored media's length; what the cuts are measured against. */
  durationMs: number;
  /** The recording's persisted cuts, in original media time. */
  cuts?: CutRange[];
}

export interface ConcatExportResult {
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

function makeAggregateError(errors: Iterable<unknown>, message: string): Error {
  const NativeAggregateError = (
    globalThis as unknown as {
      AggregateError: new (errors: Iterable<unknown>, message: string) => Error;
    }
  ).AggregateError;
  return new NativeAggregateError(errors, message);
}

let ffmpegInstancePromise: Promise<any> | null = null;
let ffmpegLogListeners: Array<(msg: string) => void> = [];

export async function loadFfmpeg(onLog?: (msg: string) => void): Promise<any> {
  if (typeof window === "undefined") {
    throw new Error("ffmpeg.wasm is only available in the browser");
  }
  if (!ffmpegInstancePromise) {
    ffmpegInstancePromise = (async () => {
      const [{ FFmpeg }, util] = await Promise.all([
        import("@ffmpeg/ffmpeg"),
        import("@ffmpeg/util"),
      ]);
      const ffmpeg = new FFmpeg();
      ffmpeg.on("log", ({ message }: { message: string }) => {
        for (const listener of ffmpegLogListeners) {
          try {
            listener(message);
          } catch {
            // a busted listener must not block the others.
          }
        }
      });
      const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm";
      await withTimeout(
        (async () => {
          const [coreURL, wasmURL] = await Promise.all([
            util.toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
            util.toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
          ]);
          await ffmpeg.load({ coreURL, wasmURL });
        })(),
        FFMPEG_LOAD_TIMEOUT_MS,
        "Loading the video encoder timed out. Check your connection and try again.",
        () => ffmpeg.terminate(),
      );
      return ffmpeg;
    })().catch((err) => {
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

  onProgress?.({ progress: 0, stage: "loading-ffmpeg" });
  let lastProgress = 0;
  const onLog = (msg: string) => {
    onProgress?.({ progress: lastProgress, stage: "encoding", message: msg });
  };
  const ffmpeg = await loadFfmpeg(onLog);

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
  let exportFailed = false;

  try {
    onProgress?.({ progress: 0, stage: "preparing" });

    const { fetchFile } = await import("@ffmpeg/util");
    await ffmpeg.writeFile(inputName, await fetchFile(recording.videoUrl));

    const kept = getKeptRanges(recording.durationMs, edits);
    const effective = effectiveDuration(recording.durationMs, edits);

    if (
      kept.length === 1 &&
      kept[0].startMs === 0 &&
      kept[0].endMs === recording.durationMs
    ) {
      const exitCode = await ffmpeg.exec([
        "-i",
        inputName,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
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
      // A recording with no sound track exports video only. The probe of the
      // input itself decides, because no stored flag is passed in here.
      const hasAudio = await resolveHasAudio(ffmpeg, inputName, undefined, {
        timeoutMs: FFMPEG_INPUT_TIMEOUT_MS,
        timeoutMessage: "Exporting this recording timed out. Try again.",
        onTimeout: () => {
          ffmpeg.terminate();
          resetFfmpegInstance();
        },
        suspendProgress: () => ffmpeg.off("progress", handleProgress),
        resumeProgress: () => ffmpeg.on("progress", handleProgress),
      });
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
        "veryfast",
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

    const safeTitle = (recording.title ?? `clip-${recording.id}`).replace(
      /[^a-z0-9-_]+/gi,
      "-",
    );
    return {
      blob,
      durationMs: effective,
      filename: `${safeTitle}.mp4`,
    };
  } catch (error) {
    exportFailed = true;
    throw error;
  } finally {
    const cleanupErrors: unknown[] = [];
    for (const name of [inputName, outputName]) {
      try {
        await ffmpeg.deleteFile(name);
      } catch (error) {
        cleanupErrors.push(error);
      }
    }
    ffmpeg.off("progress", handleProgress);
    removeFfmpegLogListener(onLog);
    if (cleanupErrors.length > 0) {
      const cleanupError = makeAggregateError(
        cleanupErrors,
        "Failed to clean up ffmpeg export files",
      );
      if (exportFailed) {
        console.warn(cleanupError);
      } else {
        throw cleanupError;
      }
    }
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
  const ffmpeg = await loadFfmpeg();
  const { fetchFile } = await import("@ffmpeg/util");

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
      () => {
        ffmpeg.terminate();
        resetFfmpegInstance();
      },
    );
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

  try {
    const inputArgs = sources.flatMap((s, i) => [
      "-i",
      `src${i}.${s.format ?? "webm"}`,
    ]);
    const encodeTimeoutMs = Math.max(
      FFMPEG_EXEC_TIMEOUT_MS,
      totalDurationMs * FFMPEG_EXEC_BUDGET_PER_MEDIA_MS,
    );
    // Probe each input itself: the stored flag defaults to true for imports,
    // so a silent source would otherwise send the graph looking for audio
    // that is not there. Probes run one at a time on the single worker.
    const probedAudio: boolean[] = [];
    for (let i = 0; i < sources.length; i++) {
      const source = sources[i] as (typeof sources)[number];
      probedAudio.push(
        await resolveHasAudio(
          ffmpeg,
          `src${i}.${source.format ?? "webm"}`,
          source.hasAudio,
          {
            timeoutMs: encodeTimeoutMs,
            timeoutMessage:
              "Combining recordings timed out. Try shorter recordings or try again.",
            onTimeout: () => {
              ffmpeg.terminate();
              resetFfmpegInstance();
            },
            suspendProgress: () => ffmpeg.off("progress", handleProgress),
            resumeProgress: () => ffmpeg.on("progress", handleProgress),
          },
        ),
      );
    }
    const includesAudio = probedAudio.every(Boolean);
    const filterParts: string[] = [];
    const concatInputs: string[] = [];
    sources.forEach((_, i) => {
      for (const range of keptBySource[i] ?? [null]) {
        const piece = concatInputs.length;
        const { video, audio } = intervalFilters(range);
        filterParts.push(
          `[${i}:v]${video},scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=decrease,pad=${targetWidth}:${targetHeight}:(ow-iw)/2:(oh-ih)/2,setsar=1[v${piece}]`,
        );
        if (includesAudio) {
          filterParts.push(`[${i}:a]${audio}[a${piece}]`);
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
      () => {
        ffmpeg.terminate();
        resetFfmpegInstance();
      },
    );
    if (exitCode !== 0) {
      throw new Error(`Could not combine recordings (ffmpeg exit ${exitCode})`);
    }

    onProgress?.({ progress: 1, stage: "finalizing" });
    const data = (await ffmpeg.readFile("stitched.mp4")) as Uint8Array;
    const blob = new Blob([data as BlobPart], { type: "video/mp4" });
    try {
      for (let i = 0; i < sources.length; i++) {
        await ffmpeg.deleteFile(`src${i}.${sources[i].format ?? "webm"}`);
      }
      await ffmpeg.deleteFile("stitched.mp4");
    } catch {
      // noop
    }
    return {
      blob,
      width: targetWidth,
      height: targetHeight,
      durationMs: totalDurationMs,
    };
  } finally {
    ffmpeg.off("progress", handleProgress);
  }
}

type FfmpegInstance = Awaited<ReturnType<typeof loadFfmpeg>>;

const PROBE_OUTPUT_NAME = "probe.null";
// The probe only has to open the stream: mapping a missing one fails before
// any decoding, and a present one stops almost immediately.
const PROBE_DURATION_S = "0.01";

/**
 * Whether an input really has an audio stream, asked of the encoder itself
 * by mapping `0:a:0`. The stored flag cannot decide this - imports default
 * it to true. Returns null when neither stream can be read, so callers fall
 * back to the flag and let the real encode report the failure.
 */
interface AudioProbeOptions {
  timeoutMs: number;
  timeoutMessage: string;
  onTimeout?: () => void;
  /** Pauses encode progress reporting while the probe runs. */
  suspendProgress?: () => void;
  resumeProgress?: () => void;
}

async function probeHasAudioStream(
  ffmpeg: FfmpegInstance,
  inputName: string,
  options: AudioProbeOptions,
): Promise<boolean | null> {
  const probe = async (selector: string): Promise<boolean> => {
    try {
      const exitCode = await withTimeout(
        ffmpeg.exec([
          "-y",
          "-i",
          inputName,
          "-map",
          selector,
          "-t",
          PROBE_DURATION_S,
          "-f",
          "null",
          PROBE_OUTPUT_NAME,
        ]),
        options.timeoutMs,
        options.timeoutMessage,
        options.onTimeout,
      );
      return exitCode === 0;
    } finally {
      try {
        await ffmpeg.deleteFile(PROBE_OUTPUT_NAME);
        // coercion-ok: best-effort removal of the empty probe scratch file.
      } catch {
        // noop - the null muxer may not create the file at all.
      }
    }
  };
  if (await probe("0:a:0")) return true;
  // No audio matched. Only call it silent when the video stream reads fine;
  // otherwise the file itself is the problem, not the missing sound.
  return (await probe("0:v:0")) ? false : null;
}

async function resolveHasAudio(
  ffmpeg: FfmpegInstance,
  inputName: string,
  flagged: boolean | undefined,
  options: AudioProbeOptions,
): Promise<boolean> {
  options.suspendProgress?.();
  try {
    const probed = await probeHasAudioStream(ffmpeg, inputName, options);
    return probed ?? flagged !== false;
  } finally {
    options.resumeProgress?.();
  }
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
