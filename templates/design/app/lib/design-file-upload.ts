import { appApiPath } from "@agent-native/core/client/api-path";
import { callAction } from "@agent-native/core/client/hooks";

import { parseUploadResponse, type ImportResult } from "@/lib/design-import";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-limits";

import { BROWSER_FIG_LIMITS } from "../../shared/fig-file-limits.js";

/** Server fallback and token-free image-hydration ceiling. Browser-local `.fig`
 * imports do not use this raw-file cap. */
export const MAX_FIG_UPLOAD_BYTES = 50 * 1024 * 1024;
export const MAX_FIG_UPLOAD_MB = MAX_FIG_UPLOAD_BYTES / 1024 / 1024;
export const MAX_BROWSER_FIG_BYTES = BROWSER_FIG_LIMITS.fileBytes;
export const MAX_BROWSER_FIG_MB = MAX_BROWSER_FIG_BYTES / 1024 / 1024;
export const MAX_BROWSER_FIG_GB = MAX_BROWSER_FIG_MB / 1024;
export const MAX_BROWSER_FIG_FRAMES = BROWSER_FIG_LIMITS.frames;

const FIG_CHUNK_BYTES = 3 * 1024 * 1024;

export type FigUploadValidationError = "invalid-extension" | "too-large";

export function validateFigUploadFile(
  file: Pick<File, "name" | "size">,
  options?: { maxBytes?: number | null },
): FigUploadValidationError | null {
  if (!file.name.toLowerCase().endsWith(".fig")) return "invalid-extension";
  const maxBytes =
    options?.maxBytes === undefined ? MAX_FIG_UPLOAD_BYTES : options.maxBytes;
  if (maxBytes !== null && file.size > maxBytes) return "too-large";
  return null;
}

export interface DesignFileUploadProgress {
  loaded: number;
  total: number;
  percent: number | null;
}

export interface UploadDesignFileOptions {
  designId: string;
  file: File;
  fallbackErrorMessage: string;
  onProgress?: (progress: DesignFileUploadProgress) => void;
}

type FigUploadOptions = UploadDesignFileOptions & {
  hydrateFileIds?: string[];
  uploadId: string;
};

async function recoverFigUpload<T extends ImportResult>(
  { designId, uploadId }: FigUploadOptions,
  failure: unknown,
): Promise<T> {
  const receipt = await callAction<{
    designId: string;
    uploadId: string;
    result: T | null;
  }>("get-fig-upload-result", { designId, uploadId }).catch(() => {
    throw failure;
  });
  if (
    receipt.uploadId === uploadId &&
    receipt.designId === designId &&
    receipt.result?.designId === designId
  ) {
    return receipt.result;
  }
  throw failure;
}

function postMultipart<T extends ImportResult>(
  options: FigUploadOptions,
): Promise<T> {
  const {
    designId,
    file,
    hydrateFileIds,
    fallbackErrorMessage,
    onProgress,
    uploadId,
  } = options;
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("designId", designId);
    form.append("uploadId", uploadId);
    if (hydrateFileIds) form.append("hydrateFileIds", hydrateFileIds.join(","));
    form.append("file", file, file.name);

    xhr.open(
      "POST",
      appApiPath(
        `/api/import-design-file?designId=${encodeURIComponent(designId)}`,
      ),
      true,
    );
    xhr.setRequestHeader("X-Agent-Native-CSRF", "1");
    xhr.withCredentials = true;
    xhr.timeout = 5 * 60 * 1000;

    xhr.upload.addEventListener("progress", (event) => {
      const total = event.lengthComputable ? event.total : 0;
      onProgress?.({
        loaded: event.loaded,
        total,
        percent:
          total > 0
            ? Math.min(100, Math.round((event.loaded / total) * 100))
            : null,
      });
    });

    xhr.addEventListener("load", () => {
      void parseUploadResponse<T>(
        {
          ok: xhr.status >= 200 && xhr.status < 300,
          status: xhr.status,
          text: async () => xhr.responseText,
        },
        fallbackErrorMessage,
      ).then((result) => {
        if (xhr.status >= 500)
          reject(new Error(result.error || fallbackErrorMessage));
        else resolve(result);
      }, reject);
    });
    xhr.addEventListener("error", () =>
      reject(new Error(fallbackErrorMessage)),
    );
    xhr.addEventListener("timeout", () =>
      reject(new Error(fallbackErrorMessage)),
    );
    xhr.addEventListener("abort", () =>
      reject(new Error(fallbackErrorMessage)),
    );
    xhr.send(form);
  }).catch((failure: unknown) => recoverFigUpload<T>(options, failure));
}

class ChunkStorageUnavailableError extends Error {}

async function postFigChunks<T extends ImportResult>(
  options: FigUploadOptions,
): Promise<T> {
  const {
    designId,
    file,
    hydrateFileIds,
    fallbackErrorMessage,
    onProgress,
    uploadId,
  } = options;
  const total = file.size;
  const chunkCount = Math.ceil(total / FIG_CHUNK_BYTES);
  let last: T | undefined;

  for (let index = 0; index < chunkCount; index++) {
    const start = index * FIG_CHUNK_BYTES;
    const end = Math.min(start + FIG_CHUNK_BYTES, total);
    const isFinal = end === total;
    const params = new URLSearchParams({
      designId,
      uploadId,
      index: String(index),
      isFinal: isFinal ? "1" : "0",
    });
    if (index === 0) {
      params.set("declaredSize", String(total));
      params.set("filename", file.name);
      if (hydrateFileIds) {
        params.set("hydrateFileIds", hydrateFileIds.join(","));
      }
    }

    try {
      const response = await fetch(
        appApiPath(`/api/import-design-file?${params.toString()}`),
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/octet-stream" },
          body: file.slice(start, end),
        },
      );
      const text = await response.text();
      if (response.status === 503 && /"storageUnavailable":true/.test(text)) {
        throw new ChunkStorageUnavailableError(text);
      }
      if (response.status >= 500 && isFinal)
        throw new Error(fallbackErrorMessage);
      last = await parseUploadResponse<T>(
        { ok: response.ok, status: response.status, text: async () => text },
        fallbackErrorMessage,
      );
    } catch (error) {
      if (error instanceof ChunkStorageUnavailableError) throw error;
      if (isFinal)
        return recoverFigUpload<T>(options, new Error(fallbackErrorMessage));
      throw new Error(fallbackErrorMessage);
    }
    if (last?.error) return last;
    onProgress?.({
      loaded: end,
      total,
      percent: Math.min(100, Math.round((end / total) * 100)),
    });
  }

  if (!last) throw new Error(fallbackErrorMessage);
  return last;
}

async function uploadFig<T extends ImportResult>(options: {
  designId: string;
  file: File;
  hydrateFileIds?: string[];
  fallbackErrorMessage: string;
  onProgress?: (progress: DesignFileUploadProgress) => void;
}): Promise<T> {
  const upload = {
    ...options,
    uploadId: crypto.randomUUID().replace(/-/g, ""),
  };
  if (options.file.size <= MAX_UPLOAD_BYTES) return postMultipart<T>(upload);
  try {
    return await postFigChunks<T>(upload);
  } catch (error) {
    if (error instanceof ChunkStorageUnavailableError) {
      return postMultipart<T>(upload);
    }
    throw error;
  }
}

export function uploadDesignFile(
  options: UploadDesignFileOptions,
): Promise<ImportResult> {
  return uploadFig<ImportResult>(options);
}

export interface FigHydrationResult extends ImportResult {
  importKind?: "fig-hydrate";
  results?: Array<{
    fileId: string;
    resolved: number;
    missing: number;
    skipped: number;
  }>;
  totalResolved?: number;
  totalMissing?: number;
}

export interface HydrateImagesFromFigOptions {
  designId: string;
  file: File;
  fileIds: string[];
  fallbackErrorMessage: string;
  onProgress?: (progress: DesignFileUploadProgress) => void;
}

export function hydrateImagesFromFig({
  fileIds,
  ...options
}: HydrateImagesFromFigOptions): Promise<FigHydrationResult> {
  return uploadFig<FigHydrationResult>({ ...options, hydrateFileIds: fileIds });
}
