import { callActionBlob } from "@agent-native/core/client/hooks";
import {
  getTransportCeilingBytes,
  stageUpload,
} from "@agent-native/core/client/staged-upload";

import {
  EXPORT_STAGED_UPLOAD_PURPOSE,
  MAX_EXPORT_REQUEST_BYTES,
  type ExportResourceReference,
} from "../../../shared/export-limits";
import {
  materializeRuntimeSnapshot,
  type RuntimeSnapshotResource,
} from "../../components/design/bridge/runtime-snapshot-resources";
import type { ExportCropRect } from "./export-capture";

const RENDER_ERROR_FALLBACK = "PNG export rendering failed."; // i18n-ignore: Logged only; the UI shows localized generic copy.
const STAGE_CONCURRENCY = 3;
const OWNED_IMAGE_TYPES = /^image\/(?:png|jpeg|gif|webp)(?:;|$)/i;

export class NativeExportRenderError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "NativeExportRenderError";
  }
}

type RenderArgs = {
  html?: string;
  htmlHandle?: string;
  width: number;
  height: number;
  scale: number;
  clip?: ExportCropRect;
  resources?: ExportResourceReference[];
};

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

function errorField(error: unknown, field: string): unknown {
  return typeof error === "object" && error !== null && field in error
    ? (error as Record<string, unknown>)[field]
    : undefined;
}

function toRenderError(error: unknown): unknown {
  const serverErrorCode = errorField(error, "errorCode");
  const status = errorField(error, "status");
  const errorCode =
    typeof serverErrorCode === "string"
      ? serverErrorCode
      : errorField(error, "timedOut") === true
        ? "export_render_timeout"
        : status === 413
          ? "export_too_large"
          : undefined;
  if (!errorCode) return error;
  const details = errorField(error, "details");
  return new NativeExportRenderError(
    error instanceof Error ? error.message : RENDER_ERROR_FALLBACK,
    errorCode,
    typeof details === "object" && details !== null
      ? (details as Record<string, unknown>)
      : undefined,
  );
}

function stagedUploadErrorCode(error: unknown): string {
  switch (errorField(error, "kind")) {
    case "storage_unavailable":
      return "export_storage_unavailable";
    case "too_large":
      return "export_file_too_large";
    case "quota_exceeded":
      return "export_too_large";
    default:
      return "export_resources_unavailable";
  }
}

function isLikelyOwnedUpload(resource: RuntimeSnapshotResource): boolean {
  if (!OWNED_IMAGE_TYPES.test(resource.mimeType)) return false;
  try {
    const url = new URL(resource.sourceUrl);
    return url.protocol === "https:" && url.origin !== window.location.origin;
  } catch {
    // coercion-ok: an unparseable source is staged, never sent as owned.
    return false;
  }
}

async function stageHtml(html: string): Promise<string> {
  try {
    const { handle } = await stageUpload(
      new Blob([html], { type: "text/html" }),
      { purpose: EXPORT_STAGED_UPLOAD_PURPOSE },
    );
    return handle;
  } catch (error) {
    throw new NativeExportRenderError(
      error instanceof Error ? error.message : RENDER_ERROR_FALLBACK,
      stagedUploadErrorCode(error),
    );
  }
}

async function stageResources(
  resources: readonly RuntimeSnapshotResource[],
): Promise<Map<string, string>> {
  const handles = new Map<string, string>();
  const controller = new AbortController();
  const queue = [...resources];
  const workers = Array.from(
    { length: Math.min(STAGE_CONCURRENCY, resources.length) },
    async () => {
      for (let resource = queue.shift(); resource; resource = queue.shift()) {
        const data = new Blob([resource.blob], { type: resource.mimeType });
        const { handle } = await stageUpload(data, {
          purpose: EXPORT_STAGED_UPLOAD_PURPOSE,
          signal: controller.signal,
        });
        handles.set(resource.key, handle);
      }
    },
  );
  try {
    await Promise.all(workers);
  } catch (error) {
    controller.abort();
    if (error instanceof NativeExportRenderError) throw error;
    throw new NativeExportRenderError(
      error instanceof Error ? error.message : RENDER_ERROR_FALLBACK,
      stagedUploadErrorCode(error),
    );
  }
  return handles;
}

async function requestRender(args: RenderArgs): Promise<Blob> {
  try {
    return await callActionBlob("render-export-png", args, {
      timeoutMs: 45_000,
      uiOnly: true,
    });
  } catch (error) {
    throw toRenderError(error);
  }
}

async function readRenderedPng(response: Blob): Promise<Blob> {
  if (response.type.startsWith("image/png")) return response;
  if (!response.type.startsWith("application/json")) {
    throw new Error("PNG export renderer returned an invalid image.");
  }
  const link = JSON.parse(await response.text()) as { downloadUrl?: unknown };
  if (typeof link.downloadUrl !== "string") {
    throw new Error("PNG export renderer returned an invalid download link.");
  }
  let png: Blob;
  try {
    const download = await fetch(link.downloadUrl, { credentials: "omit" });
    if (!download.ok) throw new Error(`HTTP ${download.status}`);
    png = await download.blob();
  } catch (error) {
    throw new NativeExportRenderError(
      `PNG export download from storage failed: ${error instanceof Error ? error.message : String(error)}`,
      "export_download_blocked",
    );
  }
  return png.type.startsWith("image/png")
    ? png
    : new Blob([png], { type: "image/png" });
}

export async function renderNativeExportPng(args: {
  html: string;
  resources?: readonly RuntimeSnapshotResource[];
  width: number;
  height: number;
  scale: number;
  clip?: ExportCropRect;
}): Promise<Blob> {
  const { resources = [], ...renderArgs } = args;
  const ceiling = await getTransportCeilingBytes();
  const requestLimit = ceiling ?? MAX_EXPORT_REQUEST_BYTES;
  const tooLarge = () =>
    new NativeExportRenderError(
      `PNG export request exceeds the ${Math.floor(requestLimit / 1_000_000)} MB limit.`,
      "export_too_large",
    );

  const inlinedLowerBound =
    byteLength(JSON.stringify(renderArgs)) +
    resources.reduce(
      (total, resource) => total + Math.ceil((resource.blob.size * 4) / 3),
      0,
    );
  if (inlinedLowerBound <= requestLimit) {
    const inlined = {
      ...renderArgs,
      html: await materializeRuntimeSnapshot(renderArgs.html, resources),
    };
    if (byteLength(JSON.stringify(inlined)) <= requestLimit) {
      return readRenderedPng(await requestRender(inlined));
    }
  }
  const owned = resources.filter(isLikelyOwnedUpload);
  const handles = await stageResources(
    resources.filter((resource) => !owned.includes(resource)),
  );
  const manifest = (ownedKeys: ReadonlySet<string>) =>
    resources.map((resource): ExportResourceReference => {
      if (ownedKeys.has(resource.key)) {
        return { key: resource.key, ownedUrl: resource.sourceUrl };
      }
      const handle = handles.get(resource.key);
      if (handle === undefined) {
        throw new Error("PNG export resource was never staged.");
      }
      return { key: resource.key, handle };
    });
  let htmlHandle: string | undefined;
  const staged = async (
    ownedKeys: ReadonlySet<string>,
  ): Promise<RenderArgs> => {
    const request: RenderArgs = {
      ...renderArgs,
      resources: manifest(ownedKeys),
    };
    if (byteLength(JSON.stringify(request)) <= requestLimit) return request;
    htmlHandle ??= await stageHtml(renderArgs.html);
    const byHandle: RenderArgs = { ...request, htmlHandle };
    delete byHandle.html;
    if (byteLength(JSON.stringify(byHandle)) > requestLimit) throw tooLarge();
    return byHandle;
  };

  const ownedKeys = new Set(owned.map((resource) => resource.key));
  try {
    return readRenderedPng(await requestRender(await staged(ownedKeys)));
  } catch (error) {
    if (
      !(error instanceof NativeExportRenderError) ||
      error.code !== "export_owned_resource_refused" ||
      !Array.isArray(error.details?.refusedKeys)
    ) {
      throw error;
    }
    const refusedKeys: unknown[] = error.details.refusedKeys;
    const refused = owned.filter((resource) =>
      refusedKeys.includes(resource.key),
    );
    if (refused.length === 0) throw error;
    for (const [key, handle] of await stageResources(refused)) {
      handles.set(key, handle);
      ownedKeys.delete(key);
    }
    return readRenderedPng(await requestRender(await staged(ownedKeys)));
  }
}
