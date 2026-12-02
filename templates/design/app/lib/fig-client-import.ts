import { callAction, getBrowserTabId } from "@agent-native/core/client/hooks";

import { bytesToBase64, utf8ByteLength } from "../../shared/fig-bytes.js";
import { BROWSER_FIG_LIMITS } from "../../shared/fig-file-limits.js";
import {
  completeFigImport,
  MAX_FIG_FRAME_HTML_BYTES,
  yieldToEventLoop,
  type FigFileImportResult,
  type FigImportSummary,
  type ImageUploader,
} from "../../shared/fig-to-frames.js";
import type { ImportResult } from "./design-import";
import type {
  FigImportWorkerRequest,
  FigImportWorkerResponse,
} from "./fig-import-worker";
import {
  assertBrowserFigSize,
  createFigImportSession,
  MAX_CLIENT_FIG_BYTES,
  MAX_CLIENT_IMAGE_BYTES,
  type RenderedBrowserFigImport,
} from "./fig-import-worker-session";

export { MAX_CLIENT_FIG_BYTES, MAX_CLIENT_IMAGE_BYTES };

const MAX_SAVE_BATCH_BYTES = 3 * 1024 * 1024;
const MAX_SAVE_BATCH_FRAMES = 32;

export interface FigClientImportProgress {
  phase: "decoding" | "rendering" | "images" | "saving";
  ratio?: number;
  saved?: number;
  total?: number;
}

export interface FigClientImportOptions {
  designId: string;
  file: File;
  prepared?: PreparedFigImport;
  onProgress?: (progress: FigClientImportProgress) => void;
}

export class FigClientImportError extends Error {
  constructor(
    message: string,
    readonly remoteMutationStarted: boolean,
  ) {
    super(message);
    this.name = "FigClientImportError";
  }
}

/** The worker crashed or never started; the file itself may be fine, so the
 * server upload route can still decode it. */
export class FigImportWorkerError extends Error {
  readonly workerFailed = true;
  constructor(message: string) {
    super(message);
    this.name = "FigImportWorkerError";
  }
}

export interface PreparedFigImport {
  file: File;
  summary: FigImportSummary;
  render(selection?: ReadonlySet<string>): Promise<RenderedBrowserFigImport>;
  dispose(): void;
}

type FigImportWorker = Omit<PreparedFigImport, "file" | "summary"> & {
  prepare(file: File): Promise<FigImportSummary>;
};

function startFigImportWorker(): FigImportWorker {
  if (typeof Worker === "undefined") {
    const session = createFigImportSession();
    return {
      prepare: (file) => session.prepare(file),
      render: async (selection) => session.render(selection),
      dispose: () => {},
    };
  }
  let worker: Worker;
  try {
    worker = new Worker(new URL("./fig-import-worker.ts", import.meta.url), {
      type: "module",
    });
  } catch (error) {
    throw new FigImportWorkerError(
      `The .fig import worker failed: ${error instanceof Error ? error.message : "it could not start"}.`,
    );
  }
  const pending = new Map<
    number,
    { resolve: (result: unknown) => void; reject: (error: Error) => void }
  >();
  let nextId = 0;
  let stopped: Error | null = null;
  const stop = (error: Error) => {
    stopped ??= error;
    worker.terminate();
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  };
  worker.onmessage = (event: MessageEvent<FigImportWorkerResponse>) => {
    const response = event.data;
    const request = pending.get(response.id);
    if (!request) return;
    pending.delete(response.id);
    if (response.ok) request.resolve(response.result);
    else request.reject(new Error(response.error));
  };
  worker.onerror = (event) => {
    event.preventDefault();
    stop(
      new FigImportWorkerError(
        `The .fig import worker failed: ${event.message || "it could not start"}.`,
      ),
    );
  };
  worker.onmessageerror = () =>
    stop(
      new FigImportWorkerError(
        "The .fig import worker sent a result that could not be read.",
      ),
    );
  const call = <T>(
    request:
      | Omit<Extract<FigImportWorkerRequest, { type: "prepare" }>, "id">
      | Omit<Extract<FigImportWorkerRequest, { type: "render" }>, "id">,
  ) =>
    new Promise<T>((resolve, reject) => {
      if (stopped) {
        reject(stopped);
        return;
      }
      const id = nextId++;
      pending.set(id, {
        resolve: resolve as (result: unknown) => void,
        reject,
      });
      worker.postMessage({ ...request, id });
    });
  return {
    prepare: (file) => call<FigImportSummary>({ type: "prepare", file }),
    render: (selection) =>
      call<RenderedBrowserFigImport>({ type: "render", selection }),
    dispose: () => stop(new Error("The .fig import was cancelled.")),
  };
}

export function browserImportId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `fig-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

async function callWithOneRetry<T>(
  action: string,
  input: Record<string, unknown>,
): Promise<T> {
  const options = { headers: { "X-Request-Source": getBrowserTabId() } };
  try {
    return (await callAction(action, input, options)) as T;
  } catch (firstError) {
    try {
      return (await callAction(action, input, options)) as T;
    } catch {
      throw firstError;
    }
  }
}

async function packSaveBatches<T>(frames: T[]): Promise<T[][]> {
  const batches: T[][] = [];
  let batch: T[] = [];
  let batchBytes = 0;
  let sliceStart = Date.now();
  for (const frame of frames) {
    if (Date.now() - sliceStart > 16) {
      await yieldToEventLoop();
      sliceStart = Date.now();
    }
    const frameBytes = utf8ByteLength(JSON.stringify(frame));
    if (
      batch.length > 0 &&
      (batch.length === MAX_SAVE_BATCH_FRAMES ||
        batchBytes + frameBytes > MAX_SAVE_BATCH_BYTES)
    ) {
      batches.push(batch);
      batch = [];
      batchBytes = 0;
    }
    batch.push(frame);
    batchBytes += frameBytes;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

function relativeFramePositions({
  frames,
  pageCount,
}: RenderedBrowserFigImport): Array<{ frameX: number; frameY: number }> | null {
  if (
    pageCount > 1 ||
    !frames.every(
      (frame) => Number.isFinite(frame.x) && Number.isFinite(frame.y),
    )
  ) {
    return null;
  }
  const minX = Math.min(...frames.map((frame) => frame.x!));
  const minY = Math.min(...frames.map((frame) => frame.y!));
  return frames.map((frame) => ({
    frameX: frame.x! - minX,
    frameY: frame.y! - minY,
  }));
}

/**
 * Uploads a rendered .fig's embedded images to file storage. Each upload is
 * staged until `finalize` releases it on a successful import, or rollback
 * `cleanup` explicitly deletes it. An upload whose delete cleanup is never
 * sent is retained once its staged receipt expires.
 */
export function browserImageUploader(
  importId: string,
  events: { onStart?: () => void; onUploaded?: () => void } = {},
): ImageUploader {
  return async ({ data, filename, mimeType }) => {
    events.onStart?.();
    const idempotencyKey = `${importId}:${filename}`;
    let uploaded: { url?: string } | null;
    try {
      uploaded = await callWithOneRetry<{ url?: string } | null>(
        "upload-image",
        {
          data: `data:${mimeType};base64,${bytesToBase64(data)}`,
          filename,
          idempotencyKey,
        },
      );
    } catch (uploadError) {
      // Lost responses can hide a write that landed, and no cleanup handle
      // exists yet. `deleted: false` means the delete is queued on the
      // in-flight upload, so only a rejected cleanup is a second failure.
      try {
        await callWithOneRetry("upload-image", {
          idempotencyKey,
          cleanup: "delete",
        });
      } catch (cleanupError) {
        const uploadMessage =
          uploadError instanceof Error
            ? uploadError.message
            : String(uploadError);
        throw new AggregateError(
          [uploadError, cleanupError],
          `${uploadMessage} Storage cleanup for the failed upload also failed.`,
          { cause: uploadError },
        );
      }
      throw uploadError;
    }
    events.onUploaded?.();
    if (!uploaded?.url) return null;
    return {
      url: uploaded.url,
      cleanup: async () => {
        const result = await callWithOneRetry<{
          alreadyMissing?: boolean;
          committed?: boolean;
          deleted?: boolean;
        }>("upload-image", { idempotencyKey, cleanup: "delete" });
        return (
          result.deleted === true ||
          result.alreadyMissing === true ||
          result.committed === true
        );
      },
      finalize: async () => {
        const result = await callWithOneRetry<{
          alreadyMissing?: boolean;
          released?: boolean;
        }>("upload-image", { idempotencyKey, cleanup: "release" });
        return result.released === true || result.alreadyMissing === true;
      },
    };
  };
}

/** Turns rendered frames into screen HTML with uploaded images, saving no screens. */
export function completeFigInBrowser(
  rendered: RenderedBrowserFigImport,
  originalName: string,
  uploader: ImageUploader,
): Promise<FigFileImportResult> {
  return completeFigImport(rendered, {
    originalName,
    ownerEmail: "",
    normalizeHtml: (content: string) => content,
    maxFrameHtmlBytes: MAX_FIG_FRAME_HTML_BYTES,
    limits: BROWSER_FIG_LIMITS,
    uploader,
  });
}

export async function importFigInBrowser(
  options: FigClientImportOptions,
): Promise<ImportResult> {
  const { designId, file, onProgress } = options;
  assertBrowserFigSize(file);
  const prepared =
    options.prepared ?? (await prepareFigImport(file, onProgress));
  let rendered: RenderedBrowserFigImport;
  try {
    onProgress?.({ phase: "rendering" });
    rendered = await prepared.render();
  } catch (error) {
    if (error instanceof FigImportWorkerError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new FigClientImportError(message, false);
  } finally {
    prepared.dispose();
  }

  let remoteMutationStarted = false;
  let uploaded = 0;
  const total = rendered.images.length;
  const importId = browserImportId();
  let converted: FigFileImportResult;
  try {
    converted = await completeFigInBrowser(
      rendered,
      file.name,
      browserImageUploader(importId, {
        onStart: () => {
          remoteMutationStarted = true;
        },
        onUploaded: () => {
          uploaded += 1;
          onProgress?.({
            phase: "images",
            ratio: total ? uploaded / total : 1,
          });
        },
      }),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new FigClientImportError(message, remoteMutationStarted);
  }

  const positions = relativeFramePositions(rendered);
  const frames = converted.files.map((frame, index) => ({
    content: frame.content,
    originalName: frame.filename,
    frameTitle: frame.preferredFrame?.title,
    frameWidth: frame.preferredFrame?.width,
    frameHeight: frame.preferredFrame?.height,
    ...positions?.[index],
    clientImportId: `${importId}:frame:${index}`,
  }));
  const batches = await packSaveBatches(frames);
  const saved: ImportResult & { files: NonNullable<ImportResult["files"]> } = {
    files: [],
    warnings: converted.warnings,
    skippedEmbeddedImageCount: rendered.skippedEmbeddedImageCount || undefined,
    skippedFrames: converted.skippedFrames.length
      ? converted.skippedFrames.map((frame) => frame.frameName)
      : undefined,
  };
  let sentFrames = 0;
  try {
    onProgress?.({ phase: "saving", ratio: 0, saved: 0, total: frames.length });
    for (const [batchIndex, batch] of batches.entries()) {
      remoteMutationStarted = true;
      sentFrames += batch.length;
      const result = await callWithOneRetry<ImportResult>(
        "import-design-source",
        {
          designId,
          sourceType: "fig-frame",
          frames: batch,
          clientImportBatchId: importId,
          clientImportFinalBatch: batchIndex === batches.length - 1,
        },
      );
      if (result.error) throw new Error(result.error);
      if (result.files?.length !== batch.length) {
        throw new Error(
          `The server confirmed ${result.files?.length ?? 0} of ${batch.length} frames in a save batch.`,
        );
      }
      saved.designId = result.designId ?? saved.designId;
      saved.files.push(...result.files);
      onProgress?.({
        phase: "saving",
        ratio: saved.files.length / frames.length,
        saved: saved.files.length,
        total: frames.length,
      });
    }
  } catch (error) {
    let framesCleanupFailed = false;
    try {
      const aborted = await callWithOneRetry<{ deletedFileIds?: unknown }>(
        "import-design-source",
        {
          designId,
          sourceType: "fig-frame",
          clientImportBatchId: importId,
          abort: true,
        },
      );
      framesCleanupFailed = !Array.isArray(aborted?.deletedFileIds);
    } catch {
      framesCleanupFailed = true;
    }
    const imageCleanupFailures = (await converted.cleanup?.()) ?? 0;
    const message = error instanceof Error ? error.message : String(error);
    const cleanupMessage = [
      framesCleanupFailed
        ? `Cleanup failed for ${sentFrames} partially imported screen${sentFrames === 1 ? "" : "s"}.`
        : "",
      imageCleanupFailures > 0
        ? `Storage cleanup failed for ${imageCleanupFailures} uploaded image${imageCleanupFailures === 1 ? "" : "s"}.`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    throw new FigClientImportError(
      cleanupMessage ? `${message} ${cleanupMessage}` : message,
      remoteMutationStarted,
    );
  }
  await converted.finalize?.();
  return {
    ...saved,
    unresolvedImageRefCount: converted.stats.unresolvedImageRefCount,
  };
}

export async function prepareFigImport(
  file: File,
  onProgress?: (progress: FigClientImportProgress) => void,
): Promise<PreparedFigImport> {
  assertBrowserFigSize(file);
  onProgress?.({ phase: "decoding" });
  const worker = startFigImportWorker();
  try {
    return { file, summary: await worker.prepare(file), ...worker };
  } catch (error) {
    worker.dispose();
    throw error;
  }
}
