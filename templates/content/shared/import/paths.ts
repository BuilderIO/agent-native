import { decodeHtmlEntities } from "./html-fragment";

const IMAGE_MEDIA_TYPES = new Map([
  ["png", "image/png"],
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"],
  ["gif", "image/gif"],
  ["webp", "image/webp"],
  ["avif", "image/avif"],
  ["svg", "image/svg+xml"],
]);

const SCHEME_RE = /^([a-z][a-z0-9+.-]*):/i;
const SAFE_LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);
const MARKDOWN_FILE_RE = /\.(md|markdown|mdx)$/i;
const FILE_EXTENSION_RE = /\.[a-z0-9]{1,8}$/i;
const CONTROL_CHARACTER_RE = /[\u0000-\u001f\u007f]/;

export type ImportReference =
  | { kind: "remote"; url: string }
  | { kind: "anchor"; url: string }
  | { kind: "data-url"; mediaType: string; url: string }
  | { kind: "relative"; path: string }
  /** A relative path that climbs above the import root. */
  | { kind: "outside"; reference: string }
  | { kind: "unsupported"; reference: string };

/**
 * Classifies a link or image reference written in an imported file, resolving
 * relative paths against the file's own folder inside the import.
 */
export function classifyImportReference(
  sourcePath: string,
  reference: string,
): ImportReference {
  const classified = classifyWrittenReference(sourcePath, reference);
  // Content Markdown keeps character references in a link as written, and an
  // HTML page decodes them, so `java&#x09;script:` would run as `javascript:`.
  const decoded = decodeHtmlEntities(reference);
  if (decoded === reference) return classified;
  const decodedKind = classifyWrittenReference(sourcePath, decoded).kind;
  return decodedKind === "unsupported" || decodedKind === "data-url"
    ? { kind: "unsupported", reference: reference.trim() }
    : classified;
}

function classifyWrittenReference(
  sourcePath: string,
  reference: string,
): ImportReference {
  const trimmed = reference.trim();
  // Browsers drop tabs, newlines, and leading control characters from a URL,
  // so `java\tscript:` would run as `javascript:` while reading as a path.
  if (!trimmed || CONTROL_CHARACTER_RE.test(trimmed)) {
    return { kind: "unsupported", reference };
  }
  if (trimmed.startsWith("#")) return { kind: "anchor", url: trimmed };
  if (trimmed.startsWith("//")) {
    return { kind: "remote", url: `https:${trimmed}` };
  }

  const scheme = SCHEME_RE.exec(trimmed)?.[1]?.toLowerCase();
  if (scheme) {
    if (scheme === "data") {
      // Without the comma there is no payload, only a header.
      const header = /^data:([^,]*),/i.exec(trimmed)?.[1];
      if (header === undefined) {
        return { kind: "unsupported", reference: trimmed };
      }
      const mediaType = header.split(";")[0]!.trim().toLowerCase();
      return { kind: "data-url", mediaType, url: trimmed };
    }
    // A Windows drive path (C:\notes\a.png) parses as a one-letter scheme.
    if (scheme.length > 1) {
      return SAFE_LINK_SCHEMES.has(scheme)
        ? { kind: "remote", url: trimmed }
        : { kind: "unsupported", reference: trimmed };
    }
  }

  const path = resolveImportPath(sourcePath, trimmed);
  return path === null
    ? { kind: "outside", reference: trimmed }
    : { kind: "relative", path };
}

/**
 * Resolves `reference` against the folder holding `sourcePath`. Both are
 * import-root-relative. Returns null when either climbs above the root.
 */
export function resolveImportPath(
  sourcePath: string,
  reference: string,
): string | null {
  const { path } = splitReferenceSuffix(reference);
  const decoded = safeDecode(path).replace(/\\/g, "/");
  const folder = decoded.startsWith("/")
    ? []
    : walkSegments([], sourcePath.replace(/\\/g, "/"))?.slice(0, -1);
  if (!folder) return null;
  const segments = walkSegments(folder, decoded);
  return segments?.length ? segments.join("/") : null;
}

export function splitReferenceSuffix(reference: string): {
  path: string;
  suffix: string;
} {
  const first = reference.search(/[?#]/);
  if (first === -1) return { path: reference, suffix: "" };
  if (FILE_EXTENSION_RE.test(safeDecode(reference.slice(0, first)))) {
    return { path: reference.slice(0, first), suffix: reference.slice(first) };
  }
  const query = reference.indexOf("?", first);
  const end = query === -1 ? reference.length : query;
  for (let at = reference.indexOf("#", first + 1); at !== -1 && at < end; ) {
    if (FILE_EXTENSION_RE.test(safeDecode(reference.slice(0, at)))) {
      return { path: reference.slice(0, at), suffix: reference.slice(at) };
    }
    at = reference.indexOf("#", at + 1);
  }
  if (
    end > first &&
    FILE_EXTENSION_RE.test(safeDecode(reference.slice(0, end)))
  ) {
    return { path: reference.slice(0, end), suffix: reference.slice(end) };
  }
  return { path: reference.slice(0, first), suffix: reference.slice(first) };
}

export function isMarkdownFilePath(path: string): boolean {
  return MARKDOWN_FILE_RE.test(path);
}

export function withoutMarkdownExtension(path: string): string {
  return path.replace(MARKDOWN_FILE_RE, "");
}

export function importFileFormat(path: string): string | null {
  return /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? null;
}

export function importImageMediaType(path: string): string | null {
  const format = importFileFormat(path);
  return format ? (IMAGE_MEDIA_TYPES.get(format) ?? null) : null;
}

export function isImportImageMediaType(mediaType: string): boolean {
  return [...IMAGE_MEDIA_TYPES.values()].includes(mediaType.toLowerCase());
}

/** Follows `path` down from `start`, or null when it climbs above the root. */
function walkSegments(start: string[], path: string): string[] | null {
  const segments = [...start];
  for (const segment of path.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (segments.length === 0) return null;
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return segments;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
