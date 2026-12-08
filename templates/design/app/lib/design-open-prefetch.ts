import { appBasePath, appPath } from "@agent-native/core/client/api-path";
import { callAction } from "@agent-native/core/client/hooks";
import { rememberRouteChunkRecoveryNavigation } from "@agent-native/core/client/route-chunk-recovery";
import type { NavigateFunction, NavigateOptions } from "react-router";

import type { DesignFileMetadata } from "@/pages/design-editor/types";

const WARM_TTL_MS = 15_000;
const WARM_SOURCE_MAX_BYTES = 1024 * 1024;

export interface WarmDesignMetadata {
  files?: DesignFileMetadata[];
}

export interface WarmSource {
  content: string;
  updatedAt: string;
}

export function navigateToDesignEditor(
  navigate: NavigateFunction,
  path: string,
  options?: NavigateOptions,
): void {
  rememberRouteChunkRecoveryNavigation(appPath(path));
  if (options) void navigate(path, options);
  else void navigate(path);
}

const started = new Map<string, number>();
const metadata = new Map<string, { at: number; data: WarmDesignMetadata }>();
const sources = new Map<string, { at: number; read: Promise<WarmSource> }>();

function sourceKey(designId: string, fileId: string) {
  return `${designId}:${fileId}`;
}

function firstScreenFile(
  files: readonly DesignFileMetadata[],
): DesignFileMetadata | undefined {
  return files.find(
    (file) => file.fileType === "html" && file.filename !== "__board__.html",
  );
}

export function warmDesignOpen(designId: string): void {
  const lastStarted = started.get(designId);
  if (lastStarted !== undefined && Date.now() - lastStarted < WARM_TTL_MS) {
    return;
  }
  started.set(designId, Date.now());
  void callAction<WarmDesignMetadata>(
    "get-design",
    { id: designId, includeFileContent: false },
    { method: "GET" },
  ).then(
    (design) => {
      metadata.set(designId, { at: Date.now(), data: design });
      const file = firstScreenFile(design.files ?? []);
      if (
        !file ||
        typeof file.contentBytes !== "number" ||
        file.contentBytes > WARM_SOURCE_MAX_BYTES
      ) {
        return;
      }
      const read = callAction<{
        files: Array<{ id: string; content: string; updatedAt: string }>;
      }>(
        "get-design",
        { id: designId, fileId: file.id },
        { method: "GET" },
      ).then((result) => {
        const source = result.files.find((entry) => entry.id === file.id);
        if (!source || typeof source.content !== "string") {
          throw new Error(`Source for screen ${file.id} was not returned`);
        }
        return { content: source.content, updatedAt: source.updatedAt };
      });
      sources.set(sourceKey(designId, file.id), { at: Date.now(), read });
      read.catch(() => sources.delete(sourceKey(designId, file.id)));
    },
    () => {
      // coercion-ok: a warm read only primes caches; the editor's own read reports any failure.
      started.delete(designId);
    },
  );
}

export function warmDesignOpenFromLocation(): void {
  if (typeof window === "undefined") return;
  const path = window.location.pathname.slice(appBasePath().length);
  const designId = /^\/design\/([^/]+)\/?$/.exec(path)?.[1];
  if (designId) warmDesignOpen(decodeURIComponent(designId));
}

export function warmedDesignRead<T>(
  designId: string | undefined,
  reviewPreview: boolean,
): { initialData?: T; initialDataUpdatedAt?: number } {
  const entry = designId && !reviewPreview ? metadata.get(designId) : undefined;
  if (!entry || Date.now() - entry.at > WARM_TTL_MS) return {};
  return {
    initialData: entry.data as unknown as T,
    initialDataUpdatedAt: entry.at,
  };
}

export function takeWarmSource(
  designId: string,
  fileId: string,
): Promise<WarmSource> | undefined {
  const key = sourceKey(designId, fileId);
  const entry = sources.get(key);
  if (!entry) return undefined;
  sources.delete(key);
  return Date.now() - entry.at <= WARM_TTL_MS ? entry.read : undefined;
}
