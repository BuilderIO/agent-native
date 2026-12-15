import type { SourceAnchor } from "./app-frames.js";

export interface RawSourceMap {
  mapUrl: string;
  sourceRoot?: string;
  sources: string[];
  sourcesContent?: Array<string | null>;
}

export interface SourceFile {
  path: string;
  content: string;
}

export function parseRawSourceMaps(value: unknown): {
  maps: RawSourceMap[];
  invalid: number;
} {
  if (!Array.isArray(value)) return { maps: [], invalid: 1 };
  const maps: RawSourceMap[] = [];
  let invalid = 0;
  for (const entry of value as unknown[]) {
    const map = entry as Partial<Record<keyof RawSourceMap, unknown>> | null;
    if (
      !map ||
      typeof map.mapUrl !== "string" ||
      !Array.isArray(map.sources) ||
      !map.sources.every((source) => typeof source === "string") ||
      !Array.isArray(map.sourcesContent) ||
      (map.sourceRoot !== undefined && typeof map.sourceRoot !== "string")
    ) {
      invalid += 1;
      continue;
    }
    maps.push({
      mapUrl: map.mapUrl,
      ...(map.sourceRoot ? { sourceRoot: map.sourceRoot } : {}),
      sources: map.sources as string[],
      sourcesContent: map.sourcesContent as Array<string | null>,
    });
  }
  return { maps, invalid };
}

export function parseSourceAnchor(value: unknown): SourceAnchor | null {
  const anchor = value as Partial<Record<keyof SourceAnchor, unknown>> | null;
  if (
    !anchor ||
    typeof anchor.file !== "string" ||
    !anchor.file ||
    typeof anchor.line !== "number" ||
    !Number.isInteger(anchor.line) ||
    anchor.line < 1 ||
    typeof anchor.column !== "number" ||
    !Number.isInteger(anchor.column) ||
    anchor.column < 0
  ) {
    return null;
  }
  return { file: anchor.file, line: anchor.line, column: anchor.column };
}

export const MAX_SOURCE_FILES = 400;
export const MAX_SOURCE_FILE_BYTES = 200_000;
export const MAX_SOURCE_TOTAL_BYTES = 4_000_000;

function sourcePath(source: string, map: RawSourceMap): string | null {
  if (!URL.canParse(map.mapUrl)) return null;
  const base = new URL(map.sourceRoot || ".", map.mapUrl);
  if (!URL.canParse(source, base)) return null;
  const path = new URL(source, base).pathname
    .replace(/^\/+/, "")
    .replace(/^@fs\//, "");
  if (
    !path ||
    path.includes("node_modules/") ||
    path.includes("\0") ||
    path.startsWith("@") ||
    path.startsWith("__")
  ) {
    return null;
  }
  return path;
}

export function sourceFilesFromMaps(maps: readonly RawSourceMap[]): {
  files: SourceFile[];
  truncated: boolean;
} {
  const files = new Map<string, string>();
  let totalBytes = 0;
  let truncated = false;
  for (const map of maps) {
    map.sources.forEach((source, index) => {
      const content = map.sourcesContent?.[index];
      const path = sourcePath(source, map);
      if (typeof content !== "string" || !path || files.has(path)) return;
      if (
        content.length > MAX_SOURCE_FILE_BYTES ||
        files.size >= MAX_SOURCE_FILES ||
        totalBytes + content.length > MAX_SOURCE_TOTAL_BYTES
      ) {
        truncated = true;
        return;
      }
      totalBytes += content.length;
      files.set(path, content);
    });
  }
  return {
    files: [...files].map(([path, content]) => ({ path, content })),
    truncated,
  };
}

export function findSourceFile(
  files: readonly SourceFile[],
  anchorFile: string,
): SourceFile | null {
  const wanted = anchorFile.replace(/^\/+/, "");
  let best: SourceFile | null = null;
  for (const file of files) {
    const matches =
      file.path === wanted ||
      file.path.endsWith(`/${wanted}`) ||
      wanted.endsWith(`/${file.path}`);
    if (matches && (!best || file.path.length > best.path.length)) best = file;
  }
  return best;
}
