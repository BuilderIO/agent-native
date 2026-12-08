import type {
  BuilderCodeBlockData,
  BuilderCodeSnippetsV2Data,
  BuilderRawBlockData,
  BuilderRawRefData,
  BuilderSymbolData,
  BuilderTabbedContentData,
  BuilderTextData,
} from "./builder-docs-blocks";
import {
  builderSourceComponentMappingFor,
  type BuilderSourceComponentMapping,
  unknownBuilderSourceComponentMappingFor,
} from "./builder-source-component-registry";
import { docToNfm, nfmToDoc } from "./nfm";
import {
  parseRegistryBlockData,
  serializeRegistryBlockToMdx,
} from "./nfm-registry";
import type {
  SourceComponentData,
  SourceComponentPreviewTable,
} from "./source-component-block";

export const BUILDER_DOCS_CONTENT_ROOT = "content/builder";
export const BUILDER_DOCS_RAW_ROOT = `${BUILDER_DOCS_CONTENT_ROOT}/.raw`;
export const BUILDER_DOCS_MDX_EXTENSION = ".builder.mdx";

export const BUILDER_DOCS_MODELS = [
  "docs-content",
  "blog-article",
  "agent-native-blog-article-test",
  "symbol",
] as const;

export type BuilderDocsModel =
  | (typeof BUILDER_DOCS_MODELS)[number]
  | (string & {});

export interface BuilderContentEntry {
  id: string;
  model: string;
  name?: string;
  published?: string;
  lastUpdated?: string | number;
  createdDate?: string | number;
  updatedDate?: string | number;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface BuilderMdxMetadata {
  model: string;
  entryId: string;
  lastUpdated?: string;
  published?: string;
  sourceHash: string;
  blocksHash: string;
  rawRoot: string;
  path: string;
}

export interface BuilderMdxFile {
  path: string;
  documentId: string;
  title: string;
  metadata: BuilderMdxMetadata;
  frontmatter: Record<string, unknown>;
  body: string;
  source: string;
}

export interface BuilderMdxBundle {
  mdx: BuilderMdxFile;
  files: Record<string, string>;
  blocks: unknown[];
}

export interface BuilderBlocksFromMdxResult {
  metadata: BuilderMdxMetadata;
  blocks: unknown[];
  blocksHash: string;
  sourceHash: string;
  warnings: string[];
}

export interface BuilderReadableBodyMergeResult {
  blocks: unknown[] | null;
  warnings: string[];
}

type MdxNode = {
  type: string;
  name?: string;
  value?: string;
  lang?: string | null;
  depth?: number;
  ordered?: boolean | null;
  children?: MdxNode[];
  attributes?: Array<{
    type: string;
    name?: string;
    value?: string | null | { type?: string; value?: string };
  }>;
  position?: {
    start?: { offset?: number };
    end?: { offset?: number };
  };
};

const FRONTMATTER_RE =
  /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n\r?\n|\r?\n|$)/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

function stableHashString(value: string): string {
  let h1 = 0xdeadbeef ^ value.length;
  let h2 = 0x41c6ce57 ^ value.length;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const value53 = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return value53.toString(36).padStart(11, "0");
}

export function stableHash(value: unknown): string {
  return stableHashString(stableStringify(value));
}

export function stableJson(value: unknown): string {
  return `${JSON.stringify(sortJson(value), null, 2)}\n`;
}

function hasAmbiguousSemanticUnitIdentity(
  baselineUnits: Array<{
    kind: string;
    markdown: string;
    segmentIndex: number;
    segmentKind: ReadableEditableSegment["kind"];
  }>,
  currentNodes: Array<{ kind: string; markdown: string }>,
): boolean {
  const currentUnits = currentNodes.filter(
    (unit) => !isReadableUnsupportedBuilderPlaceholder(unit.markdown),
  );
  const baselineIndexes = new Map<string, number[]>();
  const currentIndexes = new Map<string, number[]>();
  for (const [index, unit] of baselineUnits.entries()) {
    const key = `${unit.kind}\n${unit.markdown}`;
    baselineIndexes.set(key, [...(baselineIndexes.get(key) ?? []), index]);
  }
  for (const [index, unit] of currentUnits.entries()) {
    const key = `${unit.kind}\n${unit.markdown}`;
    currentIndexes.set(key, [...(currentIndexes.get(key) ?? []), index]);
  }

  for (const [key, indexes] of baselineIndexes) {
    const nextIndexes = currentIndexes.get(key);
    if (
      indexes.length === 1 &&
      nextIndexes?.length === 1 &&
      indexes[0] !== nextIndexes[0]
    ) {
      return true;
    }
  }

  let editableIndex = 0;
  let previousKind: string | undefined;
  let previousSegmentKind: ReadableEditableSegment["kind"] | undefined;
  let changedSegments = new Set<number>();
  for (const current of currentNodes) {
    if (isReadableUnsupportedBuilderPlaceholder(current.markdown)) {
      previousKind = undefined;
      previousSegmentKind = undefined;
      changedSegments = new Set<number>();
      continue;
    }
    const baseline = baselineUnits[editableIndex];
    editableIndex += 1;
    if (!baseline || baseline.kind !== current.kind) return true;
    if (
      previousKind !== current.kind ||
      previousSegmentKind !== baseline.segmentKind
    ) {
      changedSegments = new Set<number>();
    }
    if (baseline.markdown !== current.markdown) {
      changedSegments.add(baseline.segmentIndex);
    }
    if (changedSegments.size > 1) return true;
    previousKind = current.kind;
    previousSegmentKind = baseline.segmentKind;
  }
  return false;
}

function sortJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => sortJson(item));
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    const next = sortJson(value[key]);
    if (next !== undefined) out[key] = next;
  }
  return out;
}

function slugify(value: string, fallback = "untitled") {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90)
    .replace(/-+$/g, "");
  return slug || fallback;
}

function safePathPart(value: string, fallback = "entry") {
  return (
    value
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || fallback
  );
}

export function builderDocumentId(model: string, entryId: string) {
  const base = `builder_${safePathPart(model)}_${safePathPart(entryId)}`;
  if (base.length <= 128) return base;
  return `${base.slice(0, 112)}_${stableHash({ model, entryId }).slice(0, 12)}`;
}

export function builderRawRootForEntry(model: string, entryId: string) {
  return `${BUILDER_DOCS_RAW_ROOT}/${safePathPart(model)}/${safePathPart(
    entryId,
  )}`;
}

function modelDirectory(model: string) {
  if (model === "docs-content") return "docs";
  if (model === "blog-article") return "blog";
  if (model === "symbol") return "symbols";
  return safePathPart(model);
}

export function builderMdxPathForEntry(entry: BuilderContentEntry) {
  const data = entry.data ?? {};
  const title = builderEntryTitle(entry);
  const handle = stringFromRecord(data, [
    "handle",
    "slug",
    "urlPath",
    "url",
    "path",
  ]);
  const slug = slugify(handle?.replace(/^\/+|\/+$/g, "") || title, entry.id);
  return `${BUILDER_DOCS_CONTENT_ROOT}/${modelDirectory(
    entry.model,
  )}/${slug}${BUILDER_DOCS_MDX_EXTENSION}`;
}

function builderSymbolMdxPathForEntry(entry: BuilderContentEntry) {
  const data = entry.data ?? {};
  const title = builderEntryTitle(entry);
  const handle = stringFromRecord(data, [
    "handle",
    "slug",
    "urlPath",
    "url",
    "path",
  ]);
  const slug = slugify(handle?.replace(/^\/+|\/+$/g, "") || title, entry.id);
  return `${BUILDER_DOCS_CONTENT_ROOT}/symbols/${safePathPart(
    entry.model,
    "symbol",
  )}/${slug}${BUILDER_DOCS_MDX_EXTENSION}`;
}

function stringFromRecord(
  record: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
  }
  return null;
}

function boolFromRecord(record: Record<string, unknown>, key: string) {
  return typeof record[key] === "boolean" ? record[key] : undefined;
}

export function builderEntryTitle(entry: BuilderContentEntry) {
  const data = entry.data ?? {};
  return (
    stringFromRecord(data, ["pageTitle", "title", "name", "headline"]) ??
    (typeof entry.name === "string" && entry.name.trim()
      ? entry.name.trim()
      : entry.id)
  );
}

export function builderEntryBlocks(entry: BuilderContentEntry): unknown[] {
  const data = entry.data ?? {};
  if (Array.isArray(data.blocks)) return data.blocks;
  if (typeof data.blocksString === "string" && data.blocksString.trim()) {
    try {
      const parsed = JSON.parse(data.blocksString) as unknown;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function isZeroDimension(value: unknown) {
  return value === 0 || value === "0";
}

function isBuilderTrackingPixelBlock(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const block = value as Record<string, unknown>;
  if (block["@type"] !== "@builder.io/sdk:Element" || block.tagName !== "img") {
    return false;
  }
  const properties = block.properties;
  if (
    !properties ||
    typeof properties !== "object" ||
    Array.isArray(properties)
  ) {
    return false;
  }
  const props = properties as Record<string, unknown>;
  if (
    props.role !== "presentation" ||
    props.alt !== "" ||
    (props["aria-hidden"] !== true && props["aria-hidden"] !== "true") ||
    !isZeroDimension(props.width) ||
    !isZeroDimension(props.height) ||
    typeof props.src !== "string"
  ) {
    return false;
  }
  try {
    const src = new URL(props.src);
    return (
      (src.hostname === "builder.io" || src.hostname.endsWith(".builder.io")) &&
      src.pathname === "/api/v1/pixel"
    );
  } catch {
    return false;
  }
}

function stripBuilderTrackingPixels(value: unknown): unknown {
  if (isBuilderTrackingPixelBlock(value)) return undefined;
  if (Array.isArray(value)) {
    return value
      .map((item) => stripBuilderTrackingPixels(item))
      .filter((item) => item !== undefined);
  }
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, child]) => {
      const stripped = stripBuilderTrackingPixels(child);
      return stripped === undefined ? [] : [[key, stripped]];
    }),
  );
}

function canonicalBuilderBodyHashValue(
  value: unknown,
  keepEditorDefaults = false,
): unknown {
  if (isBuilderTrackingPixelBlock(value)) return undefined;
  if (Array.isArray(value)) {
    return value
      .map((item) => canonicalBuilderBodyHashValue(item, keepEditorDefaults))
      .filter((item) => item !== undefined);
  }
  if (!isRecord(value)) return value;

  const canonical: Record<string, unknown> = {};
  const isReference = value["@type"] === "@builder.io/core:Reference";
  const isBuilderElement = value["@type"] === "@builder.io/sdk:Element";
  const isSymbolContent =
    isRecord(value.data) && Array.isArray(value.data.blocks);
  for (const [key, child] of Object.entries(value)) {
    if (isReference && key === "value") continue;
    if (isBuilderElement && key === "id") continue;
    if (isSymbolContent && key === "rev") continue;
    const next = canonicalBuilderBodyHashValue(
      isBuilderElement && key === "component" && !keepEditorDefaults
        ? withoutBuilderEditorComponentDefaults(child)
        : child,
      keepEditorDefaults,
    );
    if (next !== undefined) canonical[key] = next;
  }
  return canonical;
}

function withoutBuilderEditorComponentDefaults(component: unknown): unknown {
  if (!isRecord(component) || component.isRSC !== null) return component;
  return Object.fromEntries(
    Object.entries(component).filter(([key]) => key !== "isRSC"),
  );
}

export function builderBlocksHash(blocks: unknown[]) {
  return stableHash(canonicalBuilderBodyHashValue(blocks));
}

export function builderBlocksHashWithEditorDefaults(blocks: unknown[]) {
  return stableHash(canonicalBuilderBodyHashValue(blocks, true));
}

export function builderSourceHash(entry: BuilderContentEntry) {
  const data = entry.data ?? {};
  return stableHash({
    id: entry.id,
    model: entry.model,
    published: entry.published,
    lastUpdated: normalizeRemoteUpdatedAt(entry),
    data: {
      ...data,
      blocks: builderEntryBlocks(entry),
      blocksString: undefined,
    },
  });
}

export function normalizeRemoteUpdatedAt(entry: BuilderContentEntry) {
  const value = entry.lastUpdated ?? entry.updatedDate ?? entry.createdDate;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string" && value.trim()) return value.trim();
  return undefined;
}

function frontmatterValue(value: unknown): string {
  if (value === undefined) return "";
  if (value === null) return "null";
  if (typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }
  return JSON.stringify(value);
}

function textValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value) ?? "";
}

function frontmatterLine(key: string, value: unknown) {
  if (value === undefined) return "";
  return `${key}: ${frontmatterValue(value)}`;
}

function frontmatterForEntry(args: {
  entry: BuilderContentEntry;
  path: string;
  sourceHash: string;
  blocksHash: string;
  rawRoot: string;
}) {
  const data = args.entry.data ?? {};
  const builder: BuilderMdxMetadata = {
    model: args.entry.model,
    entryId: args.entry.id,
    lastUpdated: normalizeRemoteUpdatedAt(args.entry),
    published: args.entry.published,
    sourceHash: args.sourceHash,
    blocksHash: args.blocksHash,
    rawRoot: args.rawRoot,
    path: args.path,
  };
  const base: Record<string, unknown> = {
    id: builderDocumentId(args.entry.model, args.entry.id),
    title: builderEntryTitle(args.entry),
    builder,
  };

  const fields =
    args.entry.model === "docs-content"
      ? ["urlPath", "pageTitle", "hideNav", "addNoIndex"]
      : [
          "handle",
          "blurb",
          "date",
          "author",
          "topics",
          "readTime",
          "image",
          "url",
        ];
  for (const field of fields) {
    if (field in data) base[field] = data[field];
  }
  return base;
}

function serializeFrontmatter(frontmatter: Record<string, unknown>) {
  const lines = Object.entries(frontmatter)
    .map(([key, value]) => frontmatterLine(key, value))
    .filter(Boolean);
  return `---\n${lines.join("\n")}\n---\n\n`;
}

function rawSidecarPath(args: {
  rawRoot: string;
  block: unknown;
  index: number;
}) {
  const id = isRecord(args.block) ? stringFromRecord(args.block, ["id"]) : null;
  const hash = stableHash(args.block).slice(0, 14);
  return `${args.rawRoot}/${safePathPart(id ?? `block-${args.index}`)}-${hash}.json`;
}

function componentName(block: unknown): string | null {
  if (!isRecord(block)) return null;
  const component = block.component;
  if (!isRecord(component)) return null;
  const name = component.name;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

function componentOptions(block: unknown): Record<string, unknown> {
  if (!isRecord(block)) return {};
  const component = block.component;
  if (!isRecord(component)) return {};
  const options = component.options;
  return isRecord(options) ? options : {};
}

function childBlocks(block: unknown): unknown[] {
  if (!isRecord(block)) return [];
  return Array.isArray(block.children) ? block.children : [];
}

function shouldReadThroughBuilderChildren(componentName: string | null) {
  return (
    builderSourceComponentMappingFor(componentName).mappingStatus === "unknown"
  );
}

function isReadableUnsupportedBuilderPlaceholder(value: string) {
  const trimmed = value.trim();
  return (
    /^>\s*Builder .+ component preserved from source\.$/.test(trimmed) ||
    /^<SourceComponent\b/.test(trimmed)
  );
}

async function countReadableSourceComponentMarkers(markdown: string) {
  return (await readableSemanticUnits(markdown)).filter(
    isReadableUnsupportedBuilderPlaceholder,
  ).length;
}

async function readableSourceComponentMarkerKeys(markdown: string) {
  const keys = new Set<string>();
  for (const unit of await readableSemanticNodes(markdown)) {
    if (!/^<SourceComponent\b/.test(unit.markdown.trim())) continue;
    const parsed = await parseRegistryBlockData(unit.markdown);
    if (parsed?.type !== "source-component") continue;
    const { rawHash } = parsed.data as SourceComponentData;
    if (parsed.base.id && rawHash) keys.add(`${parsed.base.id}\n${rawHash}`);
  }
  return keys;
}

function sourceComponentMarkerKeyForBlock(block: unknown) {
  return `${sourceComponentMarkerIdForBlock(block)}\n${stableHash(block)}`;
}

function sourceComponentMarkerIdForBlock(block: unknown) {
  return `source-component-builder-${safePathPart(
    builderBlockStableId(block, stableHash(block).slice(0, 12)),
  )}`;
}

function builderImageMarkdown(options: Record<string, unknown>) {
  const imageUrl =
    typeof options.image === "string" ? options.image.trim() : "";
  if (!imageUrl) return "";
  const altText =
    typeof options.altText === "string"
      ? options.altText.trim()
      : typeof options.alt === "string"
        ? options.alt.trim()
        : "";
  return `![${escapeMarkdownImageAlt(altText)}](${escapeMarkdownImageUrl(
    imageUrl,
  )})`;
}

function escapeMarkdownImageAlt(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\]/g, "\\]");
}

function unescapeMarkdownImageAlt(value: string) {
  return value.replace(/\\]/g, "]").replace(/\\\\/g, "\\");
}

function escapeMarkdownImageUrl(value: string) {
  return value.replace(/\\/g, "%5C").replace(/\)/g, "%29");
}

function unescapeMarkdownImageUrl(value: string) {
  return value.replace(/%29/gi, ")").replace(/%5C/gi, "\\");
}

function parseMarkdownImage(markdown: string) {
  const trimmed = markdown.trim();
  const match = trimmed.match(
    /^!\[((?:\\.|[^\]\\])*)\]\((\S+?)(?:\s+"[^"]*")?\)$/,
  );
  if (!match) return null;
  return {
    alt: unescapeMarkdownImageAlt(match[1]),
    src: unescapeMarkdownImageUrl(match[2]),
  };
}

async function readableLayoutFingerprint(markdown: string) {
  const fingerprint: string[] = [];
  for (const unit of await readableSemanticNodes(markdown)) {
    if (
      /^>\s*Builder .+ component preserved from source\.$/.test(unit.markdown)
    ) {
      fingerprint.push("source:legacy");
      continue;
    }
    if (/^<SourceComponent\b/.test(unit.markdown.trim())) {
      const parsed = await parseRegistryBlockData(unit.markdown);
      const id = parsed?.base.id || "missing-id";
      fingerprint.push(`source:${id}`);
      continue;
    }
    fingerprint.push(readableSemanticNodeKind(unit.node));
  }
  return fingerprint;
}

async function expectedReadableLayoutFingerprint(
  blocks: unknown[],
  scope: MaterialTableScope,
) {
  const fingerprint: string[] = [];
  for (const block of blocks) {
    if (!isRecord(block)) continue;
    const name = componentName(block);
    const options = componentOptions(block);
    if (name === "Text") {
      const table = possibleNativeTableHtml(textValue(options.text));
      if (table) {
        fingerprint.push(...(await readableLayoutFingerprint(table)));
        continue;
      }
      fingerprint.push(
        ...(await readableLayoutFingerprint(
          htmlToMarkdown(textValue(options.text)),
        )),
      );
      continue;
    }
    if (name === "Code Block" || name === "Blog Code Block") {
      fingerprint.push(
        ...(await readableLayoutFingerprint(
          readableCodeBlockMarkdown(options),
        )),
      );
      continue;
    }
    if (name === "Image") {
      fingerprint.push(
        ...(await readableLayoutFingerprint(builderImageMarkdown(options))),
      );
      continue;
    }
    if (name === "Video") {
      fingerprint.push(
        ...(await readableLayoutFingerprint(builderVideoMdx(options))),
      );
      continue;
    }
    const materialTable = await readableMaterialTableHtml(block, scope);
    if (materialTable) {
      fingerprint.push(...(await readableLayoutFingerprint(materialTable)));
      continue;
    }
    if (name === "Tabbed Content") {
      const tabs = Array.isArray(options.tabs) ? options.tabs : [];
      for (const tab of tabs) {
        const content =
          isRecord(tab) && Array.isArray(tab.content) ? tab.content : [];
        if (content.some(builderBlockHasReadableOutput)) {
          const label =
            isRecord(tab) && typeof tab.label === "string" ? tab.label : "Tab";
          fingerprint.push(
            ...(await readableLayoutFingerprint(`### ${label}`)),
          );
          fingerprint.push(
            ...(await expectedReadableLayoutFingerprint(content, scope)),
          );
        }
      }
      continue;
    }
    const children = childBlocks(block);
    if (shouldReadThroughBuilderChildren(name) && children.length) {
      fingerprint.push(
        ...(await expectedReadableLayoutFingerprint(children, {
          ...scope,
          insideReadThrough: true,
        })),
      );
      continue;
    }
    fingerprint.push(`source:${sourceComponentMarkerIdForBlock(block)}`);
  }
  return fingerprint;
}

async function validateReadableSourceComponentMarkers(
  markdown: string,
  sidecars: Record<string, string>,
) {
  const warnings: string[] = [];
  const markers = (await readableSemanticUnits(markdown)).filter((unit) =>
    /^<SourceComponent\b/.test(unit.trim()),
  );
  for (const marker of markers) {
    try {
      const parsed = await parseRegistryBlockData(marker);
      if (parsed?.type !== "source-component") {
        warnings.push("Readable Builder body has an invalid source marker.");
        continue;
      }
      rawBlockForData(parsed.data as SourceComponentData, sidecars);
    } catch (error) {
      warnings.push(
        error instanceof Error
          ? error.message
          : "Readable Builder body has a source marker that could not be validated.",
      );
    }
  }
  return warnings;
}

function symbolContentEntry(
  symbol: Record<string, unknown>,
): BuilderContentEntry | null {
  const content = isRecord(symbol.content) ? symbol.content : null;
  if (!content) return null;
  const rawModel = stringFromRecord(symbol, ["model"]);
  const rawEntry = stringFromRecord(symbol, ["entry"]);
  const id = stringFromRecord(content, ["id", "entry", "uid"]) ?? rawEntry;
  if (!id) return null;

  const model =
    stringFromRecord(content, ["model", "modelName", "queryModel"]) ??
    rawModel ??
    "symbol";
  const data = isRecord(content.data)
    ? (JSON.parse(JSON.stringify(content.data)) as Record<string, unknown>)
    : {};
  if (!Array.isArray(data.blocks) && Array.isArray(content.blocks)) {
    data.blocks = content.blocks;
  }
  if (!data.blocks) return null;

  return {
    ...content,
    id,
    model,
    name:
      stringFromRecord(content, ["name"]) ??
      stringFromRecord(data, ["title", "pageTitle", "name"]) ??
      id,
    published:
      typeof content.published === "string" ? content.published : undefined,
    lastUpdated:
      typeof content.lastUpdated === "string" ||
      typeof content.lastUpdated === "number"
        ? content.lastUpdated
        : typeof content.updatedDate === "string" ||
            typeof content.updatedDate === "number"
          ? content.updatedDate
          : undefined,
    data,
  };
}

function blockSummary(block: unknown) {
  const name = componentName(block);
  const options = componentOptions(block);
  if (name === "Text" && typeof options.text === "string") {
    return stripHtml(options.text).slice(0, 160);
  }
  if (typeof options.url === "string" && options.url.trim()) {
    return options.url.trim().slice(0, 160);
  }
  if (typeof options.title === "string" && options.title.trim()) {
    return options.title.trim().slice(0, 160);
  }
  return name ?? "Builder block";
}

function countArrayColumns(rows: unknown[]) {
  return rows.reduce<number>((max, row) => {
    if (Array.isArray(row)) return Math.max(max, row.length);
    if (!isRecord(row)) return max;
    for (const key of ["cells", "columns", "values"]) {
      const value = row[key];
      if (Array.isArray(value)) return Math.max(max, value.length);
    }
    return Math.max(max, Object.keys(row).length);
  }, 0);
}

function tableShapeFromOptions(options: Record<string, unknown>) {
  if (Array.isArray(options.bodyRows)) {
    const columns = options.bodyRows.reduce<number>(
      (max, row) => {
        if (!isRecord(row) || !Array.isArray(row.columns)) return max;
        return Math.max(max, row.columns.length);
      },
      Array.isArray(options.headColumns) ? options.headColumns.length : 0,
    );
    return {
      rows: options.bodyRows.length,
      columns,
    };
  }
  const candidates = [
    options.rows,
    options.data,
    isRecord(options.table) ? options.table.rows : undefined,
    isRecord(options.tableData) ? options.tableData.rows : undefined,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return {
        rows: candidate.length,
        columns: countArrayColumns(candidate),
      };
    }
  }
  const columns = Array.isArray(options.columns) ? options.columns.length : 0;
  if (columns) return { rows: 0, columns };
  return null;
}

function normalizePreviewScalar(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return stableJson(value);
}

function textFromBuilderBlocks(blocks: unknown[]): string {
  return blocks
    .map((block) => {
      const name = componentName(block);
      const options = componentOptions(block);
      if (name === "Text") {
        return stripHtml(textValue(options.text)).trim();
      }
      return textFromBuilderBlocks(childBlocks(block));
    })
    .filter(Boolean)
    .join(" ")
    .trim();
}

function materialTablePreviewFromOptions(
  options: Record<string, unknown>,
): SourceComponentPreviewTable | undefined {
  const bodyRows = Array.isArray(options.bodyRows) ? options.bodyRows : [];
  if (!bodyRows.length) return undefined;
  const headColumns = Array.isArray(options.headColumns)
    ? options.headColumns
    : [];
  const columnCount = bodyRows.reduce<number>((max, row) => {
    if (!isRecord(row) || !Array.isArray(row.columns)) return max;
    return Math.max(max, row.columns.length);
  }, headColumns.length);
  const columns = Array.from({ length: columnCount }, (_, index) => {
    const head = headColumns[index];
    const label =
      isRecord(head) && typeof head.label === "string" && head.label.trim()
        ? head.label.trim()
        : `Column ${index + 1}`;
    return { id: `column-${index + 1}`, label };
  });
  const rows = bodyRows.slice(0, 6).map((row) => {
    const rowColumns =
      isRecord(row) && Array.isArray(row.columns) ? row.columns : [];
    return Object.fromEntries(
      columns.map((column, index) => {
        const cell = rowColumns[index];
        const content =
          isRecord(cell) && Array.isArray(cell.content) ? cell.content : [];
        return [column.id, textFromBuilderBlocks(content)];
      }),
    );
  });
  return {
    columns,
    rows,
    truncated: bodyRows.length > 6,
  };
}

function tablePreviewFromRows(rows: unknown[]): SourceComponentPreviewTable {
  const records = rows.slice(0, 6).map((row) => {
    if (Array.isArray(row)) {
      return Object.fromEntries(
        row.map((cell, index) => [
          `column-${index + 1}`,
          normalizePreviewScalar(cell),
        ]),
      );
    }
    if (!isRecord(row)) return { value: normalizePreviewScalar(row) };
    if (Array.isArray(row.cells)) {
      return Object.fromEntries(
        row.cells.map((cell, index) => [
          `column-${index + 1}`,
          normalizePreviewScalar(cell),
        ]),
      );
    }
    return Object.fromEntries(
      Object.entries(row)
        .slice(0, 12)
        .map(([key, value]) => [key, normalizePreviewScalar(value)]),
    );
  });
  const columnIds = Array.from(
    new Set(records.flatMap((record) => Object.keys(record))),
  ).slice(0, 12);
  return {
    columns: columnIds.map((id, index) => ({
      id,
      label: id.startsWith("column-") ? `Column ${index + 1}` : id,
    })),
    rows: records.map((record) =>
      Object.fromEntries(columnIds.map((id) => [id, record[id] ?? ""])),
    ),
    truncated: rows.length > 6 || columnIds.length > 12,
  };
}

function tablePreviewFromOptions(
  options: Record<string, unknown>,
): SourceComponentPreviewTable | undefined {
  const materialTable = materialTablePreviewFromOptions(options);
  if (materialTable) return materialTable;
  const candidates = [
    options.rows,
    options.data,
    isRecord(options.table) ? options.table.rows : undefined,
    isRecord(options.tableData) ? options.tableData.rows : undefined,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return tablePreviewFromRows(candidate);
  }
  const columns = Array.isArray(options.columns)
    ? options.columns.slice(0, 12).map((column, index) => {
        if (typeof column === "string" && column.trim()) {
          return { id: column, label: column };
        }
        if (isRecord(column)) {
          const id =
            stringFromRecord(column, ["id", "key", "name", "field"]) ??
            `column-${index + 1}`;
          const label =
            stringFromRecord(column, ["label", "title", "name"]) ?? id;
          return { id, label };
        }
        return { id: `column-${index + 1}`, label: `Column ${index + 1}` };
      })
    : [];
  return columns.length ? { columns, rows: [], truncated: false } : undefined;
}

function pluralize(count: number, singular: string) {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

function builderSourceComponentPreview(
  block: unknown,
  mapping: BuilderSourceComponentMapping,
): Pick<
  SourceComponentData,
  "previewKind" | "previewUrl" | "previewItems" | "preview" | "summary"
> {
  const name = componentName(block);
  const options = componentOptions(block);
  const url = typeof options.url === "string" ? options.url.trim() : "";
  if (name === "Embed") {
    const summary = url ? `Embedded URL: ${url}` : "Embedded Builder content.";
    return {
      previewKind: "embed",
      previewUrl: url || undefined,
      previewItems: url ? [url] : undefined,
      preview: {
        status: url ? "available" : "unavailable",
        kind: "embed",
        label: "Builder Embed",
        summary,
        url: url || undefined,
      },
      summary,
    };
  }
  if (name === "Image") {
    const imageUrl =
      typeof options.image === "string" ? options.image.trim() : "";
    const altText =
      typeof options.altText === "string" ? options.altText.trim() : "";
    const summary = altText || "Builder image.";
    return {
      previewKind: "component",
      previewUrl: imageUrl || undefined,
      previewItems: altText ? [altText] : undefined,
      preview: {
        status: imageUrl ? "available" : "unavailable",
        kind: "component",
        label: "Builder Image",
        summary,
        url: imageUrl || undefined,
        fields: altText ? [{ label: "Alt", value: altText }] : undefined,
      },
      summary,
    };
  }
  if (mapping.id === "builder-table-preserved") {
    const shape = tableShapeFromOptions(options);
    const items = shape
      ? [pluralize(shape.rows, "row"), pluralize(shape.columns, "column")]
      : undefined;
    const summary = shape
      ? `Builder table with ${items?.join(", ")}.`
      : "Builder table component preserved from source.";
    return {
      previewKind: "table",
      previewItems: items,
      preview: {
        status: shape ? "available" : "unavailable",
        kind: "table",
        label: "Builder Table",
        summary,
        fields: items?.map((item) => {
          const [value, ...label] = item.split(" ");
          return { label: label.join(" "), value };
        }),
        table: tablePreviewFromOptions(options),
      },
      summary,
    };
  }
  if (name === "Symbol") {
    const symbol = isRecord(options.symbol) ? options.symbol : {};
    const entry = typeof symbol.entry === "string" ? symbol.entry : "";
    const model = typeof symbol.model === "string" ? symbol.model : "";
    const fields = [
      model ? { label: "Model", value: model } : null,
      entry ? { label: "Entry", value: entry } : null,
    ].filter((field): field is { label: string; value: string } =>
      Boolean(field),
    );
    const summary =
      model || entry
        ? `Builder symbol ${[model, entry].filter(Boolean).join(" / ")}.`
        : "Builder symbol reference.";
    return {
      previewKind: "symbol",
      previewItems: [model, entry].filter(Boolean),
      preview: {
        status: fields.length ? "available" : "unavailable",
        kind: "symbol",
        label: "Builder Symbol",
        summary,
        fields: fields.length ? fields : undefined,
      },
      summary,
    };
  }
  const summary = blockSummary(block);
  const previewStatus =
    mapping.mappingStatus === "unknown" ? "warning" : "available";
  return {
    previewKind: "component",
    preview: {
      status: name ? previewStatus : "unavailable",
      kind: "component",
      label: mapping.label,
      summary,
    },
    summary,
  };
}

function builderBlockStableId(block: unknown, fallback: string) {
  if (isRecord(block)) {
    const id = stringFromRecord(block, ["id"]);
    if (id) return id;
  }
  return fallback;
}

function rawRefData(args: {
  block: unknown;
  rawRef: string;
  componentName?: string;
}): BuilderRawRefData {
  return {
    rawRef: args.rawRef,
    rawHash: stableHash(args.block),
    componentName: args.componentName,
  };
}

function escapeBuilderMdxText(value: string) {
  return value.replace(/(^|[^\\])([<{}])/g, (_match, prefix, character) => {
    return `${prefix}\\${character}`;
  });
}

function unescapeBuilderMdxText(value: string) {
  return value.replace(/\\([<{}])/g, "$1");
}

interface BlocksToMdxContext {
  rawRoot: string;
  files: Record<string, string>;
  warnings: string[];
  emitReferencedEntry: (entry: BuilderContentEntry) => Promise<string>;
  insideReadThrough?: boolean;
}

async function builderBlocksToMdxBody(
  blocks: unknown[],
  ctx: BlocksToMdxContext,
) {
  const mdxBlocks: string[] = [];
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const rawRef = rawSidecarPath({ rawRoot: ctx.rawRoot, block, index });
    ctx.files[rawRef] = stableJson(block);
    mdxBlocks.push(await builderBlockToMdx(block, rawRef, ctx));
  }
  return mdxBlocks.filter(Boolean).join("\n\n").trim();
}

async function builderBlocksToReadableMdxBody(
  blocks: unknown[],
  ctx: BlocksToMdxContext,
) {
  const mdxBlocks: string[] = [];
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const rawRef = rawSidecarPath({ rawRoot: ctx.rawRoot, block, index });
    ctx.files[rawRef] = stableJson(block);
    mdxBlocks.push(await builderBlockToReadableMdx(block, rawRef, ctx));
  }
  return mdxBlocks.filter(Boolean).join("\n\n").trim();
}

export async function builderBlocksToReadableMarkdown(blocks: unknown[]) {
  return builderBlocksToReadableMdxBody(blocks, {
    rawRoot: `${BUILDER_DOCS_RAW_ROOT}/readable`,
    files: {},
    warnings: [],
    emitReferencedEntry: async (entry) => builderMdxPathForEntry(entry),
  });
}

async function builderBlockToMdx(
  block: unknown,
  rawRef: string,
  ctx: BlocksToMdxContext,
) {
  const name = componentName(block);
  const options = componentOptions(block);
  const raw = rawRefData({ block, rawRef, componentName: name ?? undefined });
  const id =
    (isRecord(block) ? stringFromRecord(block, ["id"]) : null) ??
    `builder-${stableHash(block).slice(0, 12)}`;

  if (name === "Text") {
    const data: BuilderTextData = {
      ...raw,
      body: escapeBuilderMdxText(
        htmlToMarkdown(textValue(options.text)).trim(),
      ),
    };
    return serializeRegistryBlockToMdx("builder-text", {
      id,
      data,
    });
  }

  if (name === "Code Block" || name === "Blog Code Block") {
    const data: BuilderCodeBlockData = {
      ...raw,
      code: textValue(options.code),
      language:
        typeof options.language === "string" ? options.language : undefined,
      filename:
        typeof options.filename === "string" ? options.filename : undefined,
      dark: typeof options.dark === "boolean" ? options.dark : undefined,
      url: typeof options.url === "string" ? options.url : undefined,
    };
    return serializeRegistryBlockToMdx("builder-code-block", {
      id,
      data,
    });
  }

  if (name === "CodeSnippetsV2") {
    const data: BuilderCodeSnippetsV2Data = {
      ...raw,
      modelName:
        typeof options.modelName === "string" ? options.modelName : undefined,
      modelType:
        typeof options.modelType === "string" ? options.modelType : undefined,
      customTabContent: isRecord(options.customTabContent)
        ? options.customTabContent
        : undefined,
      reuseRemixContentForHydrogen: boolFromRecord(
        options,
        "reuseRemixContentForHydrogen",
      ),
      convenientEditingMode: boolFromRecord(options, "convenientEditingMode"),
      simple: boolFromRecord(options, "simple"),
    };
    return serializeRegistryBlockToMdx("builder-code-snippets-v2", {
      id,
      data,
    });
  }

  if (name === "Tabbed Content") {
    const tabs = Array.isArray(options.tabs) ? options.tabs : [];
    const convertedTabs = await Promise.all(
      tabs.map(async (tab, tabIndex) => {
        const tabRecord = isRecord(tab) ? tab : {};
        const content = Array.isArray(tabRecord.content)
          ? tabRecord.content
          : [];
        return {
          label:
            typeof tabRecord.label === "string" && tabRecord.label.trim()
              ? tabRecord.label.trim()
              : `Tab ${tabIndex + 1}`,
          body: await builderBlocksToMdxBody(content, ctx),
        };
      }),
    );
    const data: BuilderTabbedContentData = {
      ...raw,
      title: typeof options.title === "string" ? options.title : undefined,
      tabs: convertedTabs.length
        ? convertedTabs
        : [{ label: "Tab 1", body: "" }],
    };
    return serializeRegistryBlockToMdx("builder-tabbed-content", {
      id,
      data,
    });
  }

  if (name === "Symbol") {
    const symbol = isRecord(options.symbol) ? options.symbol : {};
    const contentEntry = symbolContentEntry(symbol);
    const source = contentEntry
      ? await ctx.emitReferencedEntry(contentEntry)
      : undefined;
    const data: BuilderSymbolData = {
      ...raw,
      entry: typeof symbol.entry === "string" ? symbol.entry : undefined,
      model: typeof symbol.model === "string" ? symbol.model : undefined,
      source,
      dynamic:
        boolFromRecord(symbol, "dynamic") ??
        boolFromRecord(symbol, "isDynamic") ??
        boolFromRecord(options, "dynamicSymbol"),
      data: isRecord(symbol.data) ? symbol.data : undefined,
    };
    return serializeRegistryBlockToMdx("builder-symbol", {
      id,
      data,
    });
  }

  const mapping = builderSourceComponentMappingFor(name);
  if (mapping.mappingStatus === "preserved") {
    const data: BuilderRawBlockData = {
      ...raw,
      summary: blockSummary(block),
    };
    if (childBlocks(block).length) {
      ctx.warnings.push(
        `${mapping.label} has child blocks that are preserved only in the raw sidecar.`,
      );
    }
    return serializeRegistryBlockToMdx("builder-raw-block", {
      id,
      data,
    });
  }

  const children = childBlocks(block);
  if (children.length) {
    const childBody = await builderBlocksToMdxBody(children, ctx);
    if (childBody) return childBody;
  }

  const data: BuilderRawBlockData = {
    ...raw,
    summary: blockSummary(block),
  };
  const serialized = serializeRegistryBlockToMdx("builder-raw-block", {
    id,
    data,
  });
  if (children.length) {
    ctx.warnings.push(
      `${name ?? "Unmodeled block"} has child blocks that are preserved only in the raw sidecar.`,
    );
  }
  return serialized;
}

async function builderBlockToReadableMdx(
  block: unknown,
  rawRef: string,
  ctx: BlocksToMdxContext,
) {
  const name = componentName(block);
  const options = componentOptions(block);
  const mapping = builderSourceComponentMappingFor(name);

  if (name === "Text") {
    const table = await validatedNativeTableHtml(textValue(options.text));
    return table ?? htmlToMarkdown(textValue(options.text)).trim();
  }

  if (name === "Code Block" || name === "Blog Code Block") {
    return readableCodeBlockMarkdown(options);
  }

  if (name === "Image") {
    return builderImageMarkdown(options);
  }

  if (name === "Video") {
    return builderVideoMdx(options);
  }

  const materialTable = await readableMaterialTableHtml(block, {
    locked: new Set(),
    insideReadThrough: ctx.insideReadThrough ?? false,
  });
  if (materialTable) return materialTable;

  if (name === "Tabbed Content") {
    const tabs = Array.isArray(options.tabs) ? options.tabs : [];
    const convertedTabs = await Promise.all(
      tabs.map(async (tab, tabIndex) => {
        const tabRecord = isRecord(tab) ? tab : {};
        const content = Array.isArray(tabRecord.content)
          ? tabRecord.content
          : [];
        const label =
          typeof tabRecord.label === "string" && tabRecord.label.trim()
            ? tabRecord.label.trim()
            : `Tab ${tabIndex + 1}`;
        const body = await builderBlocksToReadableMdxBody(content, ctx);
        return body ? `### ${label}\n\n${body}` : "";
      }),
    );
    return convertedTabs.filter(Boolean).join("\n\n").trim();
  }

  const children = childBlocks(block);
  if (shouldReadThroughBuilderChildren(name) && children.length) {
    const childBody = await builderBlocksToReadableMdxBody(children, {
      ...ctx,
      insideReadThrough: true,
    });
    if (childBody) return childBody;
  }

  const markerMapping =
    mapping.readableMode === "editable-markdown"
      ? unknownBuilderSourceComponentMappingFor(name)
      : mapping;

  if (name) {
    ctx.warnings.push(
      `${markerMapping.label} is preserved in the Builder raw sidecar and shown as a read-only source component.`,
    );
  }
  const data: SourceComponentData = {
    provider: "builder",
    componentName: name || "Builder component",
    rawRef,
    rawHash: stableHash(block),
    sourceLabel: "Builder body",
    mappingId: markerMapping.id,
    mappingStatus: markerMapping.mappingStatus,
    mappingReason: markerMapping.reason,
    sourceEditState: markerMapping.sourceEditState,
    previewStatus:
      markerMapping.mappingStatus === "unknown"
        ? name
          ? "warning"
          : "unavailable"
        : name
          ? "available"
          : "unavailable",
    title: markerMapping.label,
    ...builderSourceComponentPreview(block, markerMapping),
  };
  const id = sourceComponentMarkerIdForBlock(block);
  return serializeRegistryBlockToMdx("source-component", { id, data });
}

async function readableSemanticUnits(markdown: string) {
  return (await readableSemanticNodes(markdown)).map((unit) => unit.markdown);
}

class ReadableSemanticParseError extends Error {}

async function readableSemanticNodes(markdown: string) {
  let normalized = markdown.replace(/\r\n?/g, "\n");
  let root: MdxNode;
  try {
    normalized = await contentLineBreaksAsMdx(normalized);
    root = await parseMdxRoot(normalized);
  } catch (error) {
    throw new ReadableSemanticParseError(
      error instanceof Error ? error.message : String(error),
    );
  }
  return (root.children ?? [])
    .map((node) => ({
      node,
      kind: readableSemanticNodeKind(node),
      markdown: nodeSlice(normalized, node),
    }))
    .filter((unit) => unit.markdown);
}

function readableSemanticNodeKind(node: MdxNode) {
  if (node.type === "heading") return `heading:${node.depth ?? "unknown"}`;
  if (node.type === "list") {
    return node.ordered ? "list:ordered" : "list:unordered";
  }
  if (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") {
    return `mdx:${node.name || "unknown"}`;
  }
  return node.type;
}

function fencedCodeFromMarkdown(markdown: string) {
  const trimmed = markdown.trim();
  const match = trimmed.match(
    /^(?<fence>(?<mark>[`~])\k<mark>{2,})[^\n]*\n(?:(?<code>[\s\S]*?)\n)?[ \t]*\k<fence>\k<mark>*$/,
  );
  if (!match) return trimmed;
  return match.groups?.code ?? "";
}

function codeFence(code: string, language: string) {
  const mark = language.includes("`") ? "~" : "`";
  const longestRun = Math.max(
    0,
    ...(code.match(mark === "`" ? /`+/g : /~+/g) ?? []).map(
      (run) => run.length,
    ),
  );
  return mark.repeat(Math.max(3, longestRun + 1));
}

interface ReadableEditableSegment {
  kind:
    | "text"
    | "table"
    | "material-table"
    | "code"
    | "image"
    | "video"
    | "tab-label";
  block: Record<string, unknown>;
  baseline: string;
}

function readableCodeBlockMarkdown(options: Record<string, unknown>) {
  const language =
    typeof options.language === "string" ? options.language.trim() : "";
  const code = textValue(options.code).trimEnd();
  const fence = codeFence(code, language);
  return code ? `${fence}${language}\n${code}\n${fence}` : "";
}

async function collectReadableEditableSegments(
  blocks: unknown[],
  scope: MaterialTableScope,
  segments: ReadableEditableSegment[] = [],
) {
  for (const block of blocks) {
    if (!isRecord(block)) continue;
    const name = componentName(block);
    const options = componentOptions(block);
    if (name === "Text") {
      const rawText = textValue(options.text).trim();
      const table = possibleNativeTableHtml(rawText);
      const baseline = table ?? htmlToMarkdown(rawText).trim();
      if (baseline) {
        segments.push({ kind: table ? "table" : "text", block, baseline });
      }
      continue;
    }
    if (name === "Code Block" || name === "Blog Code Block") {
      const baseline = readableCodeBlockMarkdown(options);
      if (baseline) segments.push({ kind: "code", block, baseline });
      continue;
    }
    if (name === "Image") {
      const baseline = builderImageMarkdown(options);
      if (baseline) segments.push({ kind: "image", block, baseline });
      continue;
    }
    if (name === "Video") {
      const baseline = builderVideoMdx(options);
      if (baseline) segments.push({ kind: "video", block, baseline });
      continue;
    }
    const materialTable = await readableMaterialTableHtml(block, scope);
    if (materialTable) {
      segments.push({ kind: "material-table", block, baseline: materialTable });
      continue;
    }
    if (name === "Tabbed Content") {
      const tabs = Array.isArray(options.tabs) ? options.tabs : [];
      for (let index = 0; index < tabs.length; index += 1) {
        const tab = tabs[index];
        const tabRecord = isRecord(tab) ? tab : {};
        const content = Array.isArray(tabRecord.content)
          ? tabRecord.content
          : [];
        if (!content.some(builderBlockHasReadableOutput)) continue;
        const label =
          typeof tabRecord.label === "string" && tabRecord.label.trim()
            ? tabRecord.label.trim()
            : `Tab ${index + 1}`;
        segments.push({
          kind: "tab-label",
          block: tabRecord,
          baseline: `### ${label}`,
        });
        await collectReadableEditableSegments(content, scope, segments);
      }
      continue;
    }
    if (shouldReadThroughBuilderChildren(name)) {
      await collectReadableEditableSegments(
        childBlocks(block),
        { ...scope, insideReadThrough: true },
        segments,
      );
    }
  }
  return segments;
}

function builderBlockHasReadableOutput(block: unknown): boolean {
  if (!isRecord(block)) return false;
  const name = componentName(block);
  const options = componentOptions(block);
  if (name === "Text") {
    return htmlToMarkdown(textValue(options.text)).trim().length > 0;
  }
  if (name === "Code Block" || name === "Blog Code Block") {
    return readableCodeBlockMarkdown(options).trim().length > 0;
  }
  if (name === "Image") {
    return builderImageMarkdown(options).trim().length > 0;
  }
  if (name === "Video") {
    return builderVideoMdx(options).trim().length > 0;
  }
  if (name === "Tabbed Content") {
    const tabs = Array.isArray(options.tabs) ? options.tabs : [];
    return tabs.some((tab) => {
      const content =
        isRecord(tab) && Array.isArray(tab.content) ? tab.content : [];
      return content.some(builderBlockHasReadableOutput);
    });
  }
  const children = childBlocks(block);
  return shouldReadThroughBuilderChildren(name) && children.length
    ? children.some(builderBlockHasReadableOutput)
    : true;
}

async function countExpectedReadableSourceComponentMarkers(
  blocks: unknown[],
  scope: MaterialTableScope,
): Promise<number> {
  let count = 0;
  for (const block of blocks) {
    if (!isRecord(block)) continue;
    const name = componentName(block);
    if (
      name === "Text" ||
      name === "Code Block" ||
      name === "Blog Code Block" ||
      name === "Image" ||
      name === "Video" ||
      (await readableMaterialTableHtml(block, scope))
    ) {
      continue;
    }
    const options = componentOptions(block);
    if (name === "Tabbed Content") {
      const tabs = Array.isArray(options.tabs) ? options.tabs : [];
      for (const tab of tabs) {
        const content =
          isRecord(tab) && Array.isArray(tab.content) ? tab.content : [];
        count += await countExpectedReadableSourceComponentMarkers(
          content,
          scope,
        );
      }
      continue;
    }
    const children = childBlocks(block);
    if (
      shouldReadThroughBuilderChildren(name) &&
      children.length &&
      children.some(builderBlockHasReadableOutput)
    ) {
      count += await countExpectedReadableSourceComponentMarkers(children, {
        ...scope,
        insideReadThrough: true,
      });
      continue;
    }
    count += 1;
  }
  return count;
}

async function mergeReadableBodyToBuilderBlocks(args: {
  localContent: string;
  losslessContent: string;
  sidecars: Record<string, string>;
}): Promise<BuilderReadableBodyMergeResult> {
  const baselineBlocks = await builderMdxBodyToBuilderBlocks(
    args.losslessContent,
    args.sidecars,
  );
  const sourceMarkerWarnings = await validateReadableSourceComponentMarkers(
    args.localContent,
    args.sidecars,
  );
  const scope: MaterialTableScope = {
    locked: sourceMarkerWarnings.length
      ? new Set<string>()
      : await readableSourceComponentMarkerKeys(args.localContent),
    insideReadThrough: false,
  };
  const segments = await collectReadableEditableSegments(baselineBlocks, scope);
  const expectedSourceMarkerCount =
    await countExpectedReadableSourceComponentMarkers(baselineBlocks, scope);
  const currentSourceMarkerCount = await countReadableSourceComponentMarkers(
    args.localContent,
  );
  if (expectedSourceMarkerCount !== currentSourceMarkerCount) {
    return {
      blocks: null,
      warnings: [
        `Readable Builder body changed preserved source component markers from ${expectedSourceMarkerCount} to ${currentSourceMarkerCount}; refresh or review in Builder before pushing.`,
      ],
    };
  }
  if (sourceMarkerWarnings.length) {
    return {
      blocks: null,
      warnings: sourceMarkerWarnings,
    };
  }
  const [expectedLayout, currentLayout] = await Promise.all([
    expectedReadableLayoutFingerprint(baselineBlocks, scope),
    readableLayoutFingerprint(args.localContent),
  ]);
  if (expectedLayout.join("\n") !== currentLayout.join("\n")) {
    return {
      blocks: null,
      warnings: [
        "Readable Builder body changed structure or moved or restructured preserved source component markers; refresh or review in Builder before pushing.",
      ],
    };
  }
  if (!segments.length) {
    return { blocks: baselineBlocks, warnings: [] };
  }

  const baselineUnitsBySegment = await Promise.all(
    segments.map(async (segment, segmentIndex) =>
      (await readableSemanticNodes(segment.baseline)).map((unit) => ({
        ...unit,
        segmentIndex,
        segmentKind: segment.kind,
      })),
    ),
  );
  const baselineUnitCounts = baselineUnitsBySegment.map(
    (units) => units.length,
  );
  const baselineUnits = baselineUnitsBySegment.flat();
  const currentNodes = await readableSemanticNodes(args.localContent);
  const currentUnits = currentNodes.filter(
    (unit) => !isReadableUnsupportedBuilderPlaceholder(unit.markdown),
  );
  const expectedUnitCount = baselineUnitCounts.reduce(
    (sum, count) => sum + count,
    0,
  );
  if (currentUnits.length !== expectedUnitCount) {
    return {
      blocks: null,
      warnings: [
        `Readable Builder body changed structure from ${expectedUnitCount} markdown blocks to ${currentUnits.length}; review in Builder before pushing.`,
      ],
    };
  }
  if (hasAmbiguousSemanticUnitIdentity(baselineUnits, currentNodes)) {
    return {
      blocks: null,
      warnings: [
        "Readable Builder body moved existing semantic blocks; refresh or review in Builder before pushing.",
      ],
    };
  }

  let offset = 0;
  for (let index = 0; index < segments.length; index += 1) {
    const segment = itemAt(segments, index);
    if (!segment) continue;
    const count = baselineUnitCounts[index];
    const nextMarkdown = currentUnits
      .slice(offset, offset + count)
      .map((unit) => unit.markdown)
      .join("\n\n");
    offset += count;
    if (segment.kind === "tab-label") {
      const match = nextMarkdown.trim().match(/^#{3}\s+(.+)$/);
      if (!match?.[1]?.trim()) {
        return {
          blocks: null,
          warnings: [
            "Readable Builder tab heading changed into unsupported markdown; keep it as a level-3 heading before pushing.",
          ],
        };
      }
      segment.block.label = match[1].trim();
    } else if (segment.kind === "text") {
      const nextHtml = markdownToBuilderTextHtml(nextMarkdown);
      if (
        normalizeMarkdownForCompare(nextMarkdown) !==
          normalizeMarkdownForCompare(segment.baseline) &&
        nextHtml !== markdownToBuilderTextHtml(segment.baseline)
      ) {
        const options = ensureComponentOptions(segment.block, "Text");
        options.text = nextHtml;
      }
    } else if (segment.kind === "table") {
      const table = await validatedNativeTableHtml(nextMarkdown);
      if (!table) {
        return {
          blocks: null,
          warnings: [
            "Readable Builder table changed into unsupported markup; keep it as a native Content table before pushing.",
          ],
        };
      }
      if (table === (await contentLineBreaksAsMdx(segment.baseline))) continue;
      const options = ensureComponentOptions(segment.block, "Text");
      options.text = table;
    } else if (segment.kind === "material-table") {
      const next = await materialTableFromReadableTable(nextMarkdown);
      if (!next.ok) return { blocks: null, warnings: [next.warning] };
      const current = materialTableContent(segment.block);
      if (current && sameMaterialTableContent(next.content, current)) continue;
      const rebuilt = materialTableOptions(segment.block, next.content);
      const options = ensureComponentOptions(segment.block, "Material Table");
      Object.keys(options).forEach((key) => delete options[key]);
      Object.assign(options, rebuilt);
    } else if (segment.kind === "image") {
      const options = ensureComponentOptions(segment.block, "Image");
      const image = parseMarkdownImage(nextMarkdown);
      if (!image?.src) {
        return {
          blocks: null,
          warnings: [
            "Readable Builder image changed into unsupported markdown; keep it as a standard image block before pushing.",
          ],
        };
      }
      options.image = image.src;
      options.altText = image.alt;
    } else if (segment.kind === "video") {
      const root = await parseMdxRoot(nextMarkdown);
      const children = root.children ?? [];
      const node = children.length === 1 ? children[0] : undefined;
      if (!node || node.name !== "video") {
        return {
          blocks: null,
          warnings: [
            "Readable Builder video changed into unsupported markup; keep it as a native Content video before pushing.",
          ],
        };
      }
      const converted = freshVideoBlock(node, nextMarkdown);
      const options = ensureComponentOptions(segment.block, "Video");
      Object.keys(options).forEach((key) => delete options[key]);
      Object.assign(options, componentOptions(converted));
    } else if (
      fencedCodeFromMarkdown(nextMarkdown) !==
      fencedCodeFromMarkdown(segment.baseline)
    ) {
      const options = ensureComponentOptions(
        segment.block,
        componentName(segment.block) ?? "Code Block",
      );
      options.code = fencedCodeFromMarkdown(nextMarkdown);
    }
  }

  return { blocks: baselineBlocks, warnings: [] };
}

export async function builderReadableBodyToBuilderBlocks(args: {
  localContent: string;
  losslessContent: string;
  sidecars: Record<string, string>;
}): Promise<BuilderReadableBodyMergeResult> {
  try {
    return await mergeReadableBodyToBuilderBlocks(args);
  } catch (error) {
    if (!(error instanceof ReadableSemanticParseError)) throw error;
    return {
      blocks: null,
      warnings: [
        "Readable Builder body contains text that cannot be parsed safely as MDX; review in Builder before pushing.",
      ],
    };
  }
}

export async function builderEntryToMdxBundle(
  entry: BuilderContentEntry,
): Promise<BuilderMdxBundle> {
  const files: Record<string, string> = {};
  const warnings: string[] = [];
  const emitted = new Set<string>();
  const mdx = await emitBuilderEntryToMdxFile({
    entry,
    files,
    warnings,
    emitted,
    symbolPath: false,
  });
  return { mdx, files, blocks: builderEntryBlocks(entry) };
}

export async function builderEntryToReadableMdxBundle(
  entry: BuilderContentEntry,
): Promise<BuilderMdxBundle> {
  const files: Record<string, string> = {};
  const warnings: string[] = [];
  const emitted = new Set<string>();
  const mdx = await emitBuilderEntryToMdxFile({
    entry,
    files,
    warnings,
    emitted,
    symbolPath: false,
    readableBody: true,
  });
  return { mdx, files, blocks: builderEntryBlocks(entry) };
}

async function emitBuilderEntryToMdxFile({
  entry,
  files,
  warnings,
  emitted,
  symbolPath,
  readableBody = false,
}: {
  entry: BuilderContentEntry;
  files: Record<string, string>;
  warnings: string[];
  emitted: Set<string>;
  symbolPath: boolean;
  readableBody?: boolean;
}): Promise<BuilderMdxFile> {
  const path = symbolPath
    ? builderSymbolMdxPathForEntry(entry)
    : builderMdxPathForEntry(entry);
  const key = `${entry.model}:${entry.id}:${path}`;
  if (emitted.has(key)) {
    return {
      path,
      documentId: builderDocumentId(entry.model, entry.id),
      title: builderEntryTitle(entry),
      metadata: {
        model: entry.model,
        entryId: entry.id,
        lastUpdated: normalizeRemoteUpdatedAt(entry),
        published: entry.published,
        sourceHash: builderSourceHash(entry),
        blocksHash: builderBlocksHash(builderEntryBlocks(entry)),
        rawRoot: builderRawRootForEntry(entry.model, entry.id),
        path,
      },
      frontmatter: {},
      body: "",
      source: files[path] ?? "",
    };
  }
  emitted.add(key);

  const blocks = stripBuilderTrackingPixels(
    builderEntryBlocks(entry),
  ) as unknown[];
  const rawRoot = builderRawRootForEntry(entry.model, entry.id);
  const ctx: BlocksToMdxContext = {
    rawRoot,
    files,
    warnings,
    emitReferencedEntry: async (referencedEntry) => {
      const nested = await emitBuilderEntryToMdxFile({
        entry: referencedEntry,
        files,
        warnings,
        emitted,
        symbolPath: true,
        readableBody,
      });
      return nested.path;
    },
  };
  const body = readableBody
    ? await builderBlocksToReadableMdxBody(blocks, ctx)
    : await builderBlocksToMdxBody(blocks, ctx);
  const blocksHash = builderBlocksHash(blocks);
  const sourceHash = builderSourceHash(entry);
  const frontmatter = frontmatterForEntry({
    entry,
    path,
    sourceHash,
    blocksHash,
    rawRoot,
  });
  const source = `${serializeFrontmatter(frontmatter)}${body}\n`;
  const metadata = (frontmatter.builder ?? {}) as BuilderMdxMetadata;
  const mdx: BuilderMdxFile = {
    path,
    documentId: String(frontmatter.id),
    title: String(frontmatter.title),
    metadata,
    frontmatter,
    body,
    source,
  };
  files[path] = source;
  return mdx;
}

function parseFrontmatterValue(value: string): unknown {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed === "null") return null;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed.replace(/^['"]|['"]$/g, "");
  }
}

function parseFrontmatter(raw: string): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
    if (!match) continue;
    data[match[1]] = parseFrontmatterValue(match[2] ?? "");
  }
  return data;
}

export function parseBuilderMdxFile(
  path: string,
  source: string,
): BuilderMdxFile {
  const match = source.match(FRONTMATTER_RE);
  const frontmatter = match ? parseFrontmatter(match[1]) : {};
  const builder = frontmatter.builder;
  if (!isRecord(builder)) {
    throw new Error("Missing builder frontmatter metadata.");
  }
  const metadata = normalizeBuilderMetadata(builder, path);
  const body = match ? source.slice(match[0].length).trim() : source.trim();
  return {
    path,
    documentId:
      typeof frontmatter.id === "string" && frontmatter.id.trim()
        ? frontmatter.id.trim()
        : builderDocumentId(metadata.model, metadata.entryId),
    title:
      typeof frontmatter.title === "string" && frontmatter.title.trim()
        ? frontmatter.title.trim()
        : metadata.entryId,
    metadata,
    frontmatter,
    body,
    source,
  };
}

export function normalizeBuilderMetadata(
  builder: Record<string, unknown>,
  fallbackPath = "",
): BuilderMdxMetadata {
  const model = typeof builder.model === "string" ? builder.model.trim() : "";
  const entryId =
    typeof builder.entryId === "string" ? builder.entryId.trim() : "";
  const sourceHash =
    typeof builder.sourceHash === "string" ? builder.sourceHash.trim() : "";
  const blocksHash =
    typeof builder.blocksHash === "string" ? builder.blocksHash.trim() : "";
  const rawRoot =
    typeof builder.rawRoot === "string" && builder.rawRoot.trim()
      ? builder.rawRoot.trim()
      : builderRawRootForEntry(model, entryId);
  const path =
    typeof builder.path === "string" && builder.path.trim()
      ? builder.path.trim()
      : fallbackPath;
  if (!model || !entryId || !sourceHash || !blocksHash) {
    throw new Error(
      "Builder frontmatter must include model, entryId, sourceHash, and blocksHash.",
    );
  }
  return {
    model,
    entryId,
    sourceHash,
    blocksHash,
    rawRoot,
    path,
    lastUpdated:
      typeof builder.lastUpdated === "string" ? builder.lastUpdated : undefined,
    published:
      typeof builder.published === "string" ? builder.published : undefined,
  };
}

const HTML_LINE_BREAK_TAG = /<br(?=[\s/>])([^<>]*)>(?!\s*<\/br\s*>)/gi;

function collectMdxLineBreakOffsets(node: MdxNode, offsets: Set<number>) {
  const start = node.position?.start?.offset;
  if (
    (node.type === "mdxJsxTextElement" || node.type === "mdxJsxFlowElement") &&
    node.name === "br" &&
    typeof start === "number"
  ) {
    offsets.add(start);
  }
  for (const child of node.children ?? []) {
    collectMdxLineBreakOffsets(child, offsets);
  }
  return offsets;
}

async function contentLineBreaksAsMdx(markdown: string) {
  const tags: Array<{
    start: number;
    end: number;
    selfClosing: string;
    rewrittenStart: number;
  }> = [];
  let shift = 0;
  HTML_LINE_BREAK_TAG.lastIndex = 0;
  for (
    let match = HTML_LINE_BREAK_TAG.exec(markdown);
    match;
    match = HTML_LINE_BREAK_TAG.exec(markdown)
  ) {
    const tag = match[0];
    const attributes = tag.slice(3, -1).trimEnd();
    if (attributes.endsWith("/")) continue;
    const selfClosing = `<br${attributes}/>`;
    tags.push({
      start: match.index,
      end: match.index + tag.length,
      selfClosing,
      rewrittenStart: match.index + shift,
    });
    shift += selfClosing.length - tag.length;
  }
  if (!tags.length) return markdown;
  const rewrite = (keep: (tag: (typeof tags)[number]) => boolean) => {
    let result = "";
    let cursor = 0;
    for (const tag of tags) {
      result += markdown.slice(cursor, tag.start);
      result += keep(tag)
        ? tag.selfClosing
        : markdown.slice(tag.start, tag.end);
      cursor = tag.end;
    }
    return result + markdown.slice(cursor);
  };
  const everyTag = rewrite(() => true);
  let offsets: Set<number>;
  try {
    offsets = collectMdxLineBreakOffsets(
      await parseMdxRoot(everyTag),
      new Set(),
    );
  } catch {
    return markdown;
  }
  return rewrite((tag) => offsets.has(tag.rewrittenStart));
}

async function parseMdxRoot(body: string): Promise<MdxNode> {
  const [{ unified }, remarkParse, remarkMdx] = await Promise.all([
    import("unified"),
    import("remark-parse"),
    import("remark-mdx"),
  ]);
  return unified()
    .use(remarkParse.default)
    .use(remarkMdx.default)
    .parse(body) as MdxNode;
}

function nodeSlice(body: string, node: MdxNode) {
  const start = node.position?.start?.offset;
  const end = node.position?.end?.offset;
  if (
    typeof start !== "number" ||
    typeof end !== "number" ||
    start < 0 ||
    end < start
  ) {
    return "";
  }
  return body.slice(start, end).trim();
}

function freshTextBlock(markdown: string): unknown {
  const text = markdownToBuilderTextHtml(markdown);
  return freshTextHtmlBlock(text, markdown);
}

function freshTextHtmlBlock(text: string, stableSource: string): unknown {
  return {
    "@type": "@builder.io/sdk:Element",
    "@version": 2,
    id: `builder-mdx-${stableHash(stableSource).slice(0, 16)}`,
    component: {
      name: "Text",
      options: { text },
    },
    responsiveStyles: {
      large: {
        display: "flex",
        flexDirection: "column",
        position: "relative",
      },
    },
  };
}

function assertSafeFreshCalloutNode(node: MdxNode, raw: string) {
  const rootStart = node.position?.start?.offset;
  const visit = (candidate: MdxNode) => {
    for (const child of candidate.children ?? []) {
      const childStart = child.position?.start?.offset;
      const childEnd = child.position?.end?.offset;
      const childRaw =
        typeof rootStart === "number" &&
        typeof childStart === "number" &&
        typeof childEnd === "number"
          ? raw.slice(childStart - rootStart, childEnd - rootStart).trim()
          : "";
      const emptyBlockNode =
        (child.type === "mdxJsxFlowElement" ||
          child.type === "mdxJsxTextElement") &&
        child.name === "empty-block";
      if (emptyBlockNode) {
        if (isEmptyEditorBlockSentinel(child, childRaw)) continue;
        throw new Error(
          "Unsupported Builder callout empty-block syntax. Only an attribute-free, self-closing Content editor sentinel can be omitted.",
        );
      }
      if (
        child.type === "mdxFlowExpression" ||
        child.type === "mdxTextExpression" ||
        child.type === "mdxjsEsm" ||
        child.type === "mdxJsxFlowElement" ||
        child.type === "mdxJsxTextElement"
      ) {
        throw new Error("Unsupported dynamic syntax inside Builder callout.");
      }
      visit(child);
    }
  };
  visit(node);
}

function removeSafeCalloutEmptyBlockSentinels(node: MdxNode, raw: string) {
  const rootStart = node.position?.start?.offset;
  if (typeof rootStart !== "number") return raw;
  const ranges: Array<{ start: number; end: number }> = [];

  const visit = (candidate: MdxNode) => {
    for (const child of candidate.children ?? []) {
      const start = child.position?.start?.offset;
      const end = child.position?.end?.offset;
      if (typeof start !== "number" || typeof end !== "number") {
        visit(child);
        continue;
      }
      const relativeStart = start - rootStart;
      const relativeEnd = end - rootStart;
      const childRaw = raw.slice(relativeStart, relativeEnd).trim();
      if (isEmptyEditorBlockSentinel(child, childRaw)) {
        ranges.push({ start: relativeStart, end: relativeEnd });
        continue;
      }
      visit(child);
    }
  };
  visit(node);

  return ranges
    .sort((left, right) => right.start - left.start)
    .reduce(
      (current, range) =>
        `${current.slice(0, range.start)}${current.slice(range.end)}`,
      raw,
    );
}

function findMdxOpeningTagEnd(raw: string) {
  let quote: '"' | "'" | null = null;
  let escaped = false;
  for (let index = 0; index < raw.length; index += 1) {
    const character = raw[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (character === "\\" && quote) {
      escaped = true;
      continue;
    }
    if (quote) {
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === ">") return index;
  }
  return -1;
}

function freshCalloutBlock(
  node: MdxNode,
  raw: string,
  occurrence: number,
): unknown {
  let icon = "💡";
  for (const attribute of node.attributes ?? []) {
    if (
      attribute.type !== "mdxJsxAttribute" ||
      !attribute.name ||
      (attribute.value !== null && typeof attribute.value !== "string")
    ) {
      throw new Error("Builder callout attributes must be literal values.");
    }
    if (attribute.name === "icon") {
      icon = attribute.value || "💡";
      continue;
    }
    if (attribute.name === "color") continue;
    throw new Error(
      `Unsupported Builder callout attribute: ${attribute.name}.`,
    );
  }
  assertSafeFreshCalloutNode(node, raw);

  const contentRaw = removeSafeCalloutEmptyBlockSentinels(node, raw);
  const openingEnd = findMdxOpeningTagEnd(contentRaw);
  const closingStart = contentRaw.lastIndexOf("</callout>");
  if (openingEnd < 0 || closingStart < openingEnd) {
    throw new Error("Builder callout must have an explicit closing tag.");
  }
  const markdown = contentRaw
    .slice(openingEnd + 1, closingStart)
    .split(/\r?\n/)
    .map((line) => line.replace(/^(?:\t| {2})/, ""))
    .join("\n")
    .trim();
  const content = markdownToBuilderTextHtml(markdown);
  const iconHtml = icon ? `<p><strong>${escapeHtml(icon)}</strong></p>` : "";
  return freshTextHtmlBlock(
    `<blockquote>${iconHtml}${content}</blockquote>`,
    `${raw}\n@source:${node.position?.start?.offset ?? occurrence}`,
  );
}

const BUILDER_TABLE_TAGS = new Set([
  "table",
  "colgroup",
  "col",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "p",
  "strong",
  "em",
  "code",
  "span",
  "a",
  "br",
]);

function assertSafeBuilderTableAttribute(
  tag: string,
  name: string,
  value: string | null,
) {
  if (name === "class" && tag === "table" && value === "notion-table") {
    return;
  }
  if (name === "class" && tag === "span" && value === "dark-mode-invert") {
    return;
  }
  if (
    name === "style" &&
    (tag === "table" || tag === "col") &&
    typeof value === "string" &&
    /^min-width:\s*\d+(?:\.\d+)?px;?$/.test(value.trim())
  ) {
    return;
  }
  if (
    (name === "colspan" || name === "rowspan") &&
    (tag === "th" || tag === "td") &&
    typeof value === "string" &&
    /^[1-9]\d*$/.test(value)
  ) {
    return;
  }
  if (
    name === "colwidth" &&
    (tag === "th" || tag === "td") &&
    typeof value === "string" &&
    /^\d+(?:,\d+)*$/.test(value)
  ) {
    return;
  }
  if (
    name === "href" &&
    tag === "a" &&
    typeof value === "string" &&
    value.trim()
  ) {
    const href = safeLiteralMediaUrl(value.trim(), "table link");
    if (href.protocol === "https:" || href.protocol === "http:") return;
  }
  throw new Error(`Unsupported Builder table attribute: ${tag}.${name}.`);
}

function assertSafeBuilderTableNode(node: MdxNode) {
  if (
    node.type === "mdxFlowExpression" ||
    node.type === "mdxTextExpression" ||
    node.type === "mdxjsEsm"
  ) {
    throw new Error("Unsupported dynamic syntax inside Builder table.");
  }
  if (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") {
    const tag = node.name?.toLowerCase() ?? "";
    if (!BUILDER_TABLE_TAGS.has(tag)) {
      throw new Error(
        `Unsupported Builder table component: <${node.name || "unknown"}>.`,
      );
    }
    for (const attribute of node.attributes ?? []) {
      if (
        attribute.type !== "mdxJsxAttribute" ||
        !attribute.name ||
        (attribute.value !== null && typeof attribute.value !== "string")
      ) {
        throw new Error("Builder table attributes must be literal values.");
      }
      assertSafeBuilderTableAttribute(
        tag,
        attribute.name.toLowerCase(),
        attribute.value ?? null,
      );
    }
  }
  for (const child of node.children ?? []) {
    assertSafeBuilderTableNode(child);
  }
}

function possibleNativeTableHtml(value: string) {
  const trimmed = value.trim();
  return /^<table\b[\s\S]*<\/table>$/.test(trimmed) ? trimmed : null;
}

async function validatedNativeTableHtml(value: string) {
  const candidate = possibleNativeTableHtml(value);
  if (!candidate) return null;
  const root = await parseMdxRoot(await contentLineBreaksAsMdx(candidate));
  const children = root.children ?? [];
  if (children.length !== 1 || children[0]?.name !== "table") return null;
  assertSafeBuilderTableNode(children[0]);
  return candidate;
}

function freshTableBlock(node: MdxNode, raw: string): unknown {
  assertSafeBuilderTableNode(node);
  return {
    "@type": "@builder.io/sdk:Element",
    "@version": 2,
    id: `builder-mdx-table-${stableHash(raw).slice(0, 16)}`,
    component: {
      name: "Text",
      options: { text: raw },
    },
    responsiveStyles: {
      large: {
        display: "flex",
        flexDirection: "column",
        position: "relative",
      },
    },
  };
}

const CONTENT_TABLE_ATTRIBUTES: Partial<Record<string, ReadonlySet<string>>> = {
  table: new Set(["header-row", "header-column", "fit-page-width"]),
  colgroup: new Set<string>(),
  col: new Set(["color", "width"]),
  tr: new Set(["color"]),
  td: new Set(["color", "align"]),
  th: new Set(["color", "align"]),
};

function jsxAttributeValue(node: MdxNode, name: string) {
  const attribute = node.attributes?.find(
    (candidate) =>
      candidate.type === "mdxJsxAttribute" && candidate.name === name,
  );
  return typeof attribute?.value === "string" ? attribute.value : null;
}

function hasContentTableHeaderRow(node: MdxNode) {
  return jsxAttributeValue(node, "header-row") === "true";
}

function hasContentTableAttributes(node: MdxNode): boolean {
  if (
    (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
    (node.attributes ?? []).some(
      (attribute) =>
        attribute.type === "mdxJsxAttribute" &&
        !!attribute.name &&
        CONTENT_TABLE_ATTRIBUTES[node.name?.toLowerCase() ?? ""]?.has(
          attribute.name,
        ),
    )
  ) {
    return true;
  }
  return (node.children ?? []).some(hasContentTableAttributes);
}

function assertSafeContentTableNode(node: MdxNode) {
  if (
    node.type === "mdxFlowExpression" ||
    node.type === "mdxTextExpression" ||
    node.type === "mdxjsEsm"
  ) {
    throw new Error("Unsupported dynamic syntax inside Builder table.");
  }
  if (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") {
    const tag = node.name?.toLowerCase() ?? "";
    const allowed = CONTENT_TABLE_ATTRIBUTES[tag];
    if (!allowed) {
      if (tag !== "br") {
        throw new Error(
          `Unsupported Builder table component: <${node.name || "unknown"}>.`,
        );
      }
    }
    for (const attribute of node.attributes ?? []) {
      if (
        attribute.type !== "mdxJsxAttribute" ||
        !attribute.name ||
        (attribute.value !== null && typeof attribute.value !== "string")
      ) {
        throw new Error("Builder table attributes must be literal values.");
      }
      if (!allowed?.has(attribute.name)) {
        throw new Error(
          `Unsupported Builder table attribute: ${tag}.${attribute.name}.`,
        );
      }
    }
    if (tag === "td" || tag === "th") return;
  }
  for (const child of node.children ?? []) {
    assertSafeContentTableNode(child);
  }
}

function contentTableRows(table: MdxNode): MdxNode[][] {
  const rows: MdxNode[][] = [];
  const collectCells = (node: MdxNode, cells: MdxNode[]) => {
    for (const child of node.children ?? []) {
      const tag = child.name?.toLowerCase();
      if (tag === "td" || tag === "th") cells.push(child);
      else collectCells(child, cells);
    }
  };
  const visit = (node: MdxNode) => {
    for (const child of node.children ?? []) {
      if (child.name?.toLowerCase() === "tr") {
        const cells: MdxNode[] = [];
        collectCells(child, cells);
        rows.push(cells);
      } else if (child.name?.toLowerCase() !== "colgroup") {
        visit(child);
      }
    }
  };
  visit(table);
  return rows;
}

function itemAt<T>(items: readonly T[], index: number): T | undefined {
  return index >= 0 && index < items.length ? items[index] : undefined;
}

function contentTableCellMarkdown(body: string, cell: MdxNode | undefined) {
  if (!cell) return "";
  const raw = nodeSlice(body, cell);
  const openEnd = findMdxOpeningTagEnd(raw);
  if (openEnd === -1 || raw[openEnd - 1] === "/") return "";
  return raw
    .slice(openEnd + 1)
    .replace(/<\/t[dh]>$/i, "")
    .trim();
}

function contentTableCellHtml(markdown: string) {
  return inlineMarkdownToHtml(markdown.trim(), { breaks: true });
}

function htmlToPlainText(html: string) {
  return decodeHtmlEntities(
    html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, ""),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function freshMaterialTableBlock(
  body: string,
  node: MdxNode,
  raw: string,
): unknown {
  assertSafeContentTableNode(node);
  const [headerCells = [], ...bodyRows] = contentTableRows(node);
  if (!headerCells.length) {
    throw new Error("Builder table needs at least one header cell.");
  }
  const tableId = stableHash(
    `${raw}\n@source:${node.position?.start?.offset ?? 0}`,
  ).slice(0, 16);
  const columnCount = Math.max(
    headerCells.length,
    ...bodyRows.map((cells) => cells.length),
  );
  const cellBlock = (html: string, rowIndex: number, columnIndex: number) => ({
    "@type": "@builder.io/sdk:Element",
    "@version": 2,
    id: `builder-mdx-cell-${stableHash(`${tableId}:${rowIndex}:${columnIndex}`).slice(0, 16)}`,
    component: {
      name: "Text",
      options: { text: `<p>${html}</p>` },
    },
  });
  return {
    "@type": "@builder.io/sdk:Element",
    "@version": 2,
    id: `builder-mdx-table-${tableId}`,
    component: {
      name: "Material Table",
      options: {
        headColumns: Array.from({ length: columnCount }, (_, index) => ({
          label: htmlToPlainText(
            contentTableCellHtml(
              contentTableCellMarkdown(body, itemAt(headerCells, index)),
            ),
          ),
        })),
        bodyRows: bodyRows.map((cells, rowIndex) => ({
          columns: Array.from({ length: columnCount }, (_, columnIndex) => ({
            content: [
              cellBlock(
                contentTableCellHtml(
                  contentTableCellMarkdown(body, itemAt(cells, columnIndex)),
                ),
                rowIndex,
                columnIndex,
              ),
            ],
          })),
        })),
        density: "comfortable",
      },
    },
    responsiveStyles: {
      large: {
        marginTop: "20px",
      },
    },
  };
}

interface MaterialTableContent {
  labels: string[];
  rows: string[][];
}

interface MaterialTableScope {
  locked: ReadonlySet<string>;
  insideReadThrough: boolean;
}

function isBuilderElementV2(value: Record<string, unknown>) {
  return (
    value["@type"] === "@builder.io/sdk:Element" &&
    value["@version"] === 2 &&
    typeof value.id === "string" &&
    value.id !== ""
  );
}

const MATERIAL_TABLE_CELL_MARKS: Partial<
  Record<string, { open: string; close: string }>
> = {
  strong: { open: "**", close: "**" },
  em: { open: "*", close: "*" },
  s: { open: "~~", close: "~~" },
  u: { open: '<span underline="true">', close: "</span>" },
};

const MATERIAL_TABLE_TEXT_ENTITY = /&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);/i;

function hasOnlyKeys(record: Record<string, unknown>, keys: readonly string[]) {
  return Object.keys(record).every((key) => keys.includes(key));
}

function materialTableCellText(column: unknown) {
  if (!isRecord(column) || !hasOnlyKeys(column, ["content"])) return null;
  const content = Array.isArray(column.content) ? column.content : [];
  const cell: unknown = content.length === 1 ? content[0] : undefined;
  if (
    !isRecord(cell) ||
    !hasOnlyKeys(cell, ["@type", "@version", "id", "component"]) ||
    !isBuilderElementV2(cell)
  ) {
    return null;
  }
  const component = isRecord(cell.component) ? cell.component : null;
  if (
    component?.name !== "Text" ||
    !hasOnlyKeys(component, ["name", "options", "isRSC"]) ||
    (component.isRSC ?? null) !== null
  ) {
    return null;
  }
  const options = isRecord(component.options) ? component.options : null;
  return options &&
    hasOnlyKeys(options, ["text"]) &&
    typeof options.text === "string"
    ? options.text
    : null;
}

function materialTableContent(block: unknown): MaterialTableContent | null {
  if (
    !isRecord(block) ||
    !isBuilderElementV2(block) ||
    componentName(block) !== "Material Table" ||
    childBlocks(block).length
  ) {
    return null;
  }
  const options = componentOptions(block);
  if (
    !hasOnlyKeys(options, ["headColumns", "bodyRows", "density"]) ||
    options.density !== "comfortable" ||
    !Array.isArray(options.headColumns) ||
    !Array.isArray(options.bodyRows)
  ) {
    return null;
  }
  const labels: string[] = [];
  for (const column of options.headColumns) {
    if (
      !isRecord(column) ||
      !hasOnlyKeys(column, ["label"]) ||
      typeof column.label !== "string"
    ) {
      return null;
    }
    labels.push(column.label);
  }
  if (!labels.length) return null;
  const rows: string[][] = [];
  for (const row of options.bodyRows) {
    const columns =
      isRecord(row) &&
      hasOnlyKeys(row, ["columns"]) &&
      Array.isArray(row.columns)
        ? row.columns
        : null;
    if (!columns || columns.length !== labels.length) return null;
    const cells: string[] = [];
    for (const column of columns) {
      const text = materialTableCellText(column);
      if (text === null) return null;
      cells.push(text);
    }
    rows.push(cells);
  }
  return { labels, rows };
}

function sameMaterialTableContent(
  left: MaterialTableContent,
  right: MaterialTableContent,
) {
  return stableStringify(left) === stableStringify(right);
}

function materialTableTextMarkdown(text: string) {
  if (/[\r\n]/.test(text) || MATERIAL_TABLE_TEXT_ENTITY.test(text)) {
    return null;
  }
  return text.replace(/[\\*~`$[\]<>{}|^_]/g, "\\$&");
}

function materialTableCodeMarkdown(code: string) {
  if (/[\r\n]/.test(code)) return null;
  const longestRun = Math.max(
    0,
    ...(code.match(/`+/g) ?? []).map((run) => run.length),
  );
  const fence = "`".repeat(longestRun + 1);
  const padded = /^[` ]|[` ]$/.test(code) ? ` ${code} ` : code;
  return `${fence}${padded}${fence}`;
}

function materialTableCellMarkdown(html: string) {
  const inner = /^<p>([^\n]*)<\/p>$/.exec(html)?.[1];
  if (inner === undefined) return null;
  const tags = /<(\/?)([a-z]+)((?:\s+[a-z-]+="[^"<>]*")*)\s*>/gi;
  const open: Array<{ tag: string; close: string }> = [];
  let markdown = "";
  let cursor = 0;
  for (let match = tags.exec(inner); match; match = tags.exec(inner)) {
    const text = materialTableTextMarkdown(
      decodeHtmlEntities(inner.slice(cursor, match.index)),
    );
    if (text === null) return null;
    markdown += text;
    cursor = tags.lastIndex;
    const name = itemAt(match, 2);
    const rawAttributes = itemAt(match, 3);
    if (name === undefined || rawAttributes === undefined) return null;
    const tag = name.toLowerCase();
    const attributes = rawAttributes.trim();
    if (match[1]) {
      const opened = open.pop();
      if (!opened || opened.tag !== tag || attributes) return null;
      markdown += opened.close;
      continue;
    }
    if (tag === "br" && !attributes) {
      markdown += "<br>";
      continue;
    }
    if (tag === "code" && !attributes) {
      const end = inner.indexOf("</code>", cursor);
      const code =
        end === -1
          ? null
          : materialTableCodeMarkdown(
              decodeHtmlEntities(inner.slice(cursor, end)),
            );
      if (code === null) return null;
      markdown += code;
      cursor = end + "</code>".length;
      tags.lastIndex = cursor;
      continue;
    }
    const href = /^href="([^"]*)"$/.exec(attributes)?.[1];
    if (tag === "a" && href !== undefined) {
      const url = decodeHtmlEntities(href);
      if (!/^[^\s()<>[\]\\`]+$/.test(url)) return null;
      markdown += "[";
      open.push({ tag, close: `](${url})` });
      continue;
    }
    const mark = MATERIAL_TABLE_CELL_MARKS[tag];
    if (!mark || attributes) return null;
    markdown += mark.open;
    open.push({ tag, close: mark.close });
  }
  const rest = materialTableTextMarkdown(
    decodeHtmlEntities(inner.slice(cursor)),
  );
  return rest === null || open.length ? null : markdown + rest;
}

function readableMaterialTableRows(content: MaterialTableContent) {
  const rows: string[][] = [];
  for (const [rowIndex, cells] of [content.labels, ...content.rows].entries()) {
    const row: string[] = [];
    for (const cell of cells) {
      const markdown =
        rowIndex === 0
          ? materialTableTextMarkdown(cell)
          : materialTableCellMarkdown(cell);
      if (markdown === null) return null;
      row.push(markdown);
    }
    rows.push(row);
  }
  return rows;
}

const UNSUPPORTED_MATERIAL_TABLE_WARNING =
  "Readable Builder table changed into unsupported markup; keep it as a Content table with a header row before pushing.";

type MaterialTableWrite =
  | { ok: true; content: MaterialTableContent }
  | { ok: false; warning: string };

async function materialTableFromReadableTable(
  markdown: string,
): Promise<MaterialTableWrite> {
  try {
    const body = await contentLineBreaksAsMdx(markdown.trim());
    const root = await parseMdxRoot(body);
    const children = root.children ?? [];
    const node = children.length === 1 ? children[0] : undefined;
    const content =
      node?.name === "table" && hasContentTableHeaderRow(node)
        ? materialTableContent(
            freshMaterialTableBlock(body, node, nodeSlice(body, node)),
          )
        : null;
    return content
      ? { ok: true, content }
      : { ok: false, warning: UNSUPPORTED_MATERIAL_TABLE_WARNING };
  } catch (error) {
    return {
      ok: false,
      warning:
        error instanceof Error
          ? `${UNSUPPORTED_MATERIAL_TABLE_WARNING} ${error.message}`
          : UNSUPPORTED_MATERIAL_TABLE_WARNING,
    };
  }
}

async function writesMaterialTable(
  markdown: string,
  content: MaterialTableContent,
) {
  const written = await materialTableFromReadableTable(markdown);
  return written.ok && sameMaterialTableContent(written.content, content);
}

async function readableMaterialTableHtml(
  block: unknown,
  scope: MaterialTableScope,
) {
  const content = materialTableContent(block);
  if (
    !content ||
    scope.insideReadThrough ||
    scope.locked.has(sourceComponentMarkerKeyForBlock(block))
  ) {
    return null;
  }
  const rows = readableMaterialTableRows(content);
  if (!rows) return null;
  const table = docToNfm(
    nfmToDoc(
      [
        '<table header-row="true">',
        ...rows.flatMap((cells) => [
          "<tr>",
          ...cells.map((cell) => `<td>${cell}</td>`),
          "</tr>",
        ]),
        "</table>",
      ].join("\n"),
    ),
  );
  return docToNfm(nfmToDoc(table)) === table &&
    (await writesMaterialTable(table, content))
    ? table
    : null;
}

function materialTableCellId(
  block: Record<string, unknown>,
  rowIndex: number,
  columnIndex: number,
) {
  const rows: unknown = componentOptions(block).bodyRows;
  const row: unknown = Array.isArray(rows) ? itemAt(rows, rowIndex) : undefined;
  const column: unknown =
    isRecord(row) && Array.isArray(row.columns)
      ? itemAt(row.columns, columnIndex)
      : undefined;
  const cell: unknown =
    isRecord(column) && Array.isArray(column.content)
      ? itemAt(column.content, 0)
      : undefined;
  if (isRecord(cell) && typeof cell.id === "string") return cell.id;
  const blockId = typeof block.id === "string" ? block.id : "";
  return `builder-mdx-cell-${stableHash(`${blockId}:${rowIndex}:${columnIndex}`).slice(0, 16)}`;
}

function materialTableOptions(
  block: Record<string, unknown>,
  content: MaterialTableContent,
) {
  return {
    headColumns: content.labels.map((label) => ({ label })),
    bodyRows: content.rows.map((cells, rowIndex) => ({
      columns: cells.map((text, columnIndex) => ({
        content: [
          {
            "@type": "@builder.io/sdk:Element",
            "@version": 2,
            id: materialTableCellId(block, rowIndex, columnIndex),
            component: { name: "Text", options: { text } },
          },
        ],
      })),
    })),
    density: "comfortable",
  };
}

const BUILDER_CODE_BLOCK_LANGUAGE_ALIASES: Record<string, string> = {
  "": "plain",
  text: "plain",
  txt: "plain",
  plaintext: "plain",
  js: "javascript",
  ts: "typescript",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  console: "bash",
  yml: "yaml",
  md: "markdown",
  ps1: "powershell",
  pwsh: "powershell",
};

function builderCodeBlockLanguage(lang: string | null | undefined) {
  const info = (lang ?? "").trim().toLowerCase();
  const language = info.startsWith("{") ? "" : info;
  return BUILDER_CODE_BLOCK_LANGUAGE_ALIASES[language] ?? language;
}

function freshCodeBlock(node: MdxNode, raw: string): unknown {
  return {
    "@type": "@builder.io/sdk:Element",
    "@version": 2,
    id: `builder-mdx-code-${stableHash(`${raw}\n@source:${node.position?.start?.offset ?? 0}`).slice(0, 16)}`,
    component: {
      name: "Code Block",
      options: {
        code: node.value ?? "",
        language: builderCodeBlockLanguage(node.lang),
        dark: true,
      },
    },
    responsiveStyles: {
      large: {
        marginTop: "20px",
        paddingLeft: "20px",
        borderRadius: "4px",
        paddingRight: "20px",
        // guard:allow-raw-color — Builder's blog styles its code blocks with these values
        backgroundColor: "rgba(40,44,52,1)",
        // guard:allow-raw-color — Builder's blog styles its code blocks with these values
        boxShadow: "0 2px 6px 0 rgba(0,0,0,0.27)",
      },
    },
  };
}

function freshImageBlock(markdown: string): Record<string, unknown> | null {
  const image = parseMarkdownImage(markdown);
  if (!image?.src) {
    if (markdown.trimStart().startsWith("![")) {
      throw new Error(
        "Builder image must use literal Markdown image syntax with an absolute URL.",
      );
    }
    return null;
  }
  let imageUrl: URL;
  try {
    imageUrl = new URL(image.src);
  } catch {
    throw new Error("Builder image src must be an absolute URL.");
  }
  if (
    (imageUrl.protocol !== "https:" && imageUrl.protocol !== "http:") ||
    imageUrl.username ||
    imageUrl.password
  ) {
    throw new Error("Builder image src must use a safe HTTP(S) URL.");
  }
  return {
    "@type": "@builder.io/sdk:Element",
    "@version": 2,
    id: `builder-mdx-image-${stableHash(markdown).slice(0, 16)}`,
    component: {
      name: "Image",
      options: {
        image: imageUrl.toString(),
        altText: image.alt,
      },
    },
    responsiveStyles: {
      large: {
        display: "flex",
        flexDirection: "column",
        position: "relative",
      },
    },
  };
}

function nodeBlocksWithStandaloneImages(
  body: string,
  node: MdxNode,
): unknown[] | null {
  const nodeStart = node.position?.start?.offset;
  const nodeEnd = node.position?.end?.offset;
  if (typeof nodeStart !== "number" || typeof nodeEnd !== "number") {
    return null;
  }
  const standaloneImages: MdxNode[] = [];
  const visit = (candidate: MdxNode) => {
    if (candidate.type === "image") {
      const start = candidate.position?.start?.offset;
      const end = candidate.position?.end?.offset;
      if (typeof start !== "number" || typeof end !== "number") return;
      const lineStart = body.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const nextNewline = body.indexOf("\n", end);
      const lineEnd = nextNewline === -1 ? body.length : nextNewline;
      if (
        body.slice(lineStart, start).trim() === "" &&
        body.slice(end, lineEnd).trim() === ""
      ) {
        standaloneImages.push(candidate);
      }
      return;
    }
    for (const child of candidate.children ?? []) visit(child);
  };
  visit(node);
  if (standaloneImages.length === 0) return null;

  const blocks: unknown[] = [];
  let cursor = nodeStart;
  for (const imageNode of standaloneImages) {
    const start = imageNode.position!.start!.offset!;
    const end = imageNode.position!.end!.offset!;
    const prose = body.slice(cursor, start).trim();
    if (prose) blocks.push(freshTextBlock(prose));
    const image = freshImageBlock(body.slice(start, end));
    if (!image) {
      throw new Error("Builder standalone image could not be converted.");
    }
    blocks.push(image);
    cursor = end;
  }
  const trailingProse = body.slice(cursor, nodeEnd).trim();
  if (trailingProse) blocks.push(freshTextBlock(trailingProse));
  return blocks;
}

function isEmptyEditorBlockSentinel(node: MdxNode, raw: string) {
  return (
    node.name === "empty-block" &&
    (node.attributes ?? []).length === 0 &&
    (node.children ?? []).length === 0 &&
    /^<empty-block\s*\/>$/.test(raw)
  );
}

function containsUnsupportedEmptyBlockSyntax(
  node: MdxNode,
  raw: string,
): boolean {
  return node.type !== "code" && /<\/?empty-block\b/i.test(raw);
}

function safeLiteralMediaUrl(value: string, label: string) {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Builder video ${label} must be an absolute URL.`);
  }
  if (
    (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error(`Builder video ${label} must use a safe HTTP(S) URL.`);
  }
  return parsed;
}

function literalVideoBoolean(value: string | null, name: string) {
  if (value === null || value === "" || value === name || value === "true") {
    return true;
  }
  if (value === "false") return false;
  throw new Error(`Builder video attribute ${name} must be a literal boolean.`);
}

function freshVideoBlock(node: MdxNode, raw: string): unknown {
  if ((node.children ?? []).length > 0) {
    throw new Error("Builder video cannot contain child content.");
  }
  const allowed = new Set([
    "src",
    "poster",
    "preload",
    "controls",
    "autoplay",
    "muted",
    "loop",
    "playsinline",
    "width",
    "height",
    "title",
  ]);
  const values = new Map<string, string | null>();
  for (const attribute of node.attributes ?? []) {
    if (
      attribute.type !== "mdxJsxAttribute" ||
      !attribute.name ||
      (attribute.value !== null && typeof attribute.value !== "string")
    ) {
      throw new Error("Builder video attributes must be literal values.");
    }
    const name = attribute.name.toLowerCase();
    if (!allowed.has(name)) {
      throw new Error(`Unsupported Builder video attribute: ${name}.`);
    }
    if (values.has(name)) {
      throw new Error(`Duplicate Builder video attribute: ${name}.`);
    }
    values.set(name, attribute.value ?? null);
  }

  const src = values.get("src");
  if (typeof src !== "string" || !src.trim()) {
    throw new Error("Builder video requires a literal src attribute.");
  }
  const videoUrl = safeLiteralMediaUrl(src.trim(), "src");
  if (!videoUrl.pathname.toLowerCase().endsWith(".mp4")) {
    throw new Error("Builder video src must reference an MP4 file.");
  }

  const options: Record<string, unknown> = {
    video: videoUrl.toString(),
    autoPlay: false,
    controls: false,
    muted: false,
    loop: false,
    playsInline: false,
  };
  for (const [attribute, option] of [
    ["autoplay", "autoPlay"],
    ["controls", "controls"],
    ["muted", "muted"],
    ["loop", "loop"],
    ["playsinline", "playsInline"],
  ] as const) {
    if (values.has(attribute)) {
      options[option] = literalVideoBoolean(
        values.get(attribute) ?? null,
        attribute,
      );
    }
  }

  const poster = values.get("poster");
  if (typeof poster === "string" && poster.trim()) {
    options.posterImage = safeLiteralMediaUrl(
      poster.trim(),
      "poster",
    ).toString();
  } else if (values.has("poster")) {
    throw new Error("Builder video poster must be a literal URL.");
  }

  const preload = values.get("preload");
  if (typeof preload === "string" && preload.trim()) {
    if (!new Set(["none", "metadata", "auto"]).has(preload)) {
      throw new Error("Builder video preload must be none, metadata, or auto.");
    }
    options.preload = preload;
  } else if (values.has("preload")) {
    throw new Error("Builder video preload must have a literal value.");
  }

  for (const dimension of ["width", "height"] as const) {
    const value = values.get(dimension);
    if (typeof value === "string" && /^\d+$/.test(value) && Number(value) > 0) {
      options[dimension] = Number(value);
      continue;
    }
    if (values.has(dimension)) {
      throw new Error(`Builder video ${dimension} must be a positive integer.`);
    }
  }

  const title = values.get("title");
  if (title === null && values.has("title")) {
    throw new Error("Builder video title must have a literal value.");
  }

  return {
    "@type": "@builder.io/sdk:Element",
    "@version": 2,
    id: `builder-mdx-video-${stableHash(raw).slice(0, 16)}`,
    component: {
      name: "Video",
      options,
    },
    responsiveStyles: {
      large: {
        display: "flex",
        flexDirection: "column",
        position: "relative",
      },
    },
  };
}

function builderVideoMdx(options: Record<string, unknown>) {
  const source =
    typeof options.video === "string"
      ? options.video.trim()
      : typeof options.src === "string"
        ? options.src.trim()
        : "";
  if (!source) return "";
  let src: string;
  try {
    src = safeLiteralMediaUrl(source, "src").toString();
  } catch {
    return "";
  }
  if (!new URL(src).pathname.toLowerCase().endsWith(".mp4")) return "";

  const attributes = [`src="${escapeHtml(src)}"`];
  const poster =
    typeof options.posterImage === "string" ? options.posterImage.trim() : "";
  if (poster) {
    try {
      attributes.push(
        `poster="${escapeHtml(safeLiteralMediaUrl(poster, "poster").toString())}"`,
      );
    } catch {
      return "";
    }
  }
  if (
    typeof options.preload === "string" &&
    new Set(["none", "metadata", "auto"]).has(options.preload)
  ) {
    attributes.push(`preload="${options.preload}"`);
  }
  for (const [option, attribute] of [
    ["autoPlay", "autoplay"],
    ["controls", "controls"],
    ["muted", "muted"],
    ["loop", "loop"],
    ["playsInline", "playsinline"],
  ] as const) {
    if (options[option] === true) attributes.push(attribute);
  }
  for (const dimension of ["width", "height"] as const) {
    const value = options[dimension];
    if (typeof value === "number" && Number.isInteger(value) && value > 0) {
      attributes.push(`${dimension}="${value}"`);
    }
  }
  return `<video ${attributes.join(" ")}></video>`;
}

function rawBlockForData(
  data: BuilderRawRefData,
  sidecars: Record<string, string>,
): Record<string, unknown> {
  if (!data.rawRef || !data.rawHash) {
    throw new Error("Builder MDX block is missing rawRef/rawHash.");
  }
  const raw = sidecars[data.rawRef];
  if (raw === undefined) {
    throw new Error(`Missing Builder raw sidecar: ${data.rawRef}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? `Invalid Builder raw sidecar ${data.rawRef}: ${error.message}`
        : `Invalid Builder raw sidecar ${data.rawRef}.`,
    );
  }
  const actualHash = stableHash(parsed);
  if (actualHash !== data.rawHash) {
    throw new Error(
      `Builder raw sidecar hash mismatch for ${data.rawRef}: expected ${data.rawHash}, got ${actualHash}.`,
    );
  }
  return JSON.parse(JSON.stringify(parsed)) as Record<string, unknown>;
}

function ensureComponentOptions(
  block: Record<string, unknown>,
  name: string,
): Record<string, unknown> {
  const component = isRecord(block.component) ? block.component : {};
  component.name = name;
  const options = isRecord(component.options) ? component.options : {};
  component.options = options;
  block.component = component;
  return options;
}

function normalizeMarkdownForCompare(markdown: string) {
  return markdown.replace(/\r\n/g, "\n").trim();
}

function applyTextData(
  data: BuilderTextData,
  sidecars: Record<string, string>,
) {
  const block = rawBlockForData(data, sidecars);
  const rawOptions = componentOptions(block);
  const originalBody = htmlToMarkdown(textValue(rawOptions.text));
  const body = unescapeBuilderMdxText(data.body);
  if (
    normalizeMarkdownForCompare(body) ===
    normalizeMarkdownForCompare(originalBody)
  ) {
    return block;
  }
  const options = ensureComponentOptions(block, data.componentName ?? "Text");
  options.text = markdownToBuilderTextHtml(body);
  return block;
}

function applyCodeBlockData(
  data: BuilderCodeBlockData,
  sidecars: Record<string, string>,
) {
  const block = rawBlockForData(data, sidecars);
  const options = ensureComponentOptions(
    block,
    data.componentName ?? "Code Block",
  );
  options.code = data.code;
  if (data.language !== undefined) options.language = data.language;
  if (data.filename !== undefined) options.filename = data.filename;
  if (data.dark !== undefined) options.dark = data.dark;
  if (data.url !== undefined) options.url = data.url;
  return block;
}

function applyCodeSnippetsV2Data(
  data: BuilderCodeSnippetsV2Data,
  sidecars: Record<string, string>,
) {
  const block = rawBlockForData(data, sidecars);
  const options = ensureComponentOptions(block, "CodeSnippetsV2");
  for (const key of [
    "modelName",
    "modelType",
    "customTabContent",
    "reuseRemixContentForHydrogen",
    "convenientEditingMode",
    "simple",
  ] as const) {
    if (data[key] !== undefined) options[key] = data[key];
  }
  return block;
}

async function applyTabbedContentData(
  data: BuilderTabbedContentData,
  sidecars: Record<string, string>,
) {
  const block = rawBlockForData(data, sidecars);
  const options = ensureComponentOptions(block, "Tabbed Content");
  if (data.title !== undefined) options.title = data.title;
  const rawTabs = Array.isArray(options.tabs) ? options.tabs : [];
  options.tabs = await Promise.all(
    data.tabs.map(async (tab, index) => {
      const rawTab = isRecord(rawTabs[index])
        ? (JSON.parse(JSON.stringify(rawTabs[index])) as Record<
            string,
            unknown
          >)
        : {};
      return {
        ...rawTab,
        label: tab.label,
        content: await builderMdxBodyToBuilderBlocks(tab.body, sidecars),
      };
    }),
  );
  return block;
}

function applySymbolData(
  data: BuilderSymbolData,
  sidecars: Record<string, string>,
) {
  const block = rawBlockForData(data, sidecars);
  const options = ensureComponentOptions(block, "Symbol");
  const symbol = isRecord(options.symbol) ? options.symbol : {};
  const rawEntry =
    typeof symbol.entry === "string" && symbol.entry.trim()
      ? symbol.entry
      : undefined;
  const rawModel =
    typeof symbol.model === "string" && symbol.model.trim()
      ? symbol.model
      : undefined;
  if (data.entry !== undefined && data.entry !== rawEntry) {
    throw new Error(
      "Builder Symbol entry is read-only in Builder MDX. Pull or retarget the Symbol through an explicit Builder workflow.",
    );
  }
  if (data.model !== undefined && data.model !== rawModel) {
    throw new Error(
      "Builder Symbol model is read-only in Builder MDX. Pull or retarget the Symbol through an explicit Builder workflow.",
    );
  }
  if (data.data !== undefined) symbol.data = data.data;
  options.symbol = symbol;
  return block;
}

async function blockFromMdxComponent(
  raw: string,
  sidecars: Record<string, string>,
): Promise<Record<string, unknown> | null> {
  const parsed = await parseRegistryBlockData(raw);
  if (!parsed) return null;
  switch (parsed.type) {
    case "builder-text":
      return applyTextData(parsed.data as BuilderTextData, sidecars);
    case "builder-code-block":
      return applyCodeBlockData(parsed.data as BuilderCodeBlockData, sidecars);
    case "builder-code-snippets-v2":
      return applyCodeSnippetsV2Data(
        parsed.data as BuilderCodeSnippetsV2Data,
        sidecars,
      );
    case "builder-tabbed-content":
      return await applyTabbedContentData(
        parsed.data as BuilderTabbedContentData,
        sidecars,
      );
    case "builder-symbol":
      return applySymbolData(parsed.data as BuilderSymbolData, sidecars);
    case "builder-raw-block":
      return rawBlockForData(parsed.data as BuilderRawBlockData, sidecars);
    case "source-component":
      return rawBlockForData(parsed.data as SourceComponentData, sidecars);
    default:
      return null;
  }
}

export async function builderMdxBodyToBuilderBlocks(
  source: string,
  sidecars: Record<string, string>,
) {
  const body = await contentLineBreaksAsMdx(source);
  const root = await parseMdxRoot(body);
  const blocks: unknown[] = [];
  for (const [childIndex, child] of (root.children ?? []).entries()) {
    const raw = nodeSlice(body, child);
    if (!raw) continue;
    if (
      child.type === "mdxJsxFlowElement" ||
      child.type === "mdxJsxTextElement"
    ) {
      if (isEmptyEditorBlockSentinel(child, raw)) {
        continue;
      }
      if (child.name === "video") {
        blocks.push(freshVideoBlock(child, raw));
        continue;
      }
      if (child.name === "table") {
        if (hasContentTableHeaderRow(child)) {
          blocks.push(freshMaterialTableBlock(body, child, raw));
          continue;
        }
        if (hasContentTableAttributes(child)) {
          throw new Error(
            "Builder tables need a header row. Turn on the table's header row in Content before saving.",
          );
        }
        blocks.push(freshTableBlock(child, raw));
        continue;
      }
      if (child.name === "callout") {
        blocks.push(freshCalloutBlock(child, raw, childIndex));
        continue;
      }
      const block = await blockFromMdxComponent(raw, sidecars);
      if (block) {
        blocks.push(block);
        continue;
      }
      throw new Error(
        `Unsupported Builder MDX component: <${child.name || "unknown"}>.`,
      );
    }
    if (child.type === "mdxjsEsm") {
      throw new Error(
        "Unsupported Builder MDX syntax: import/export statements cannot be pushed to Builder.",
      );
    }
    if (containsUnsupportedEmptyBlockSyntax(child, raw)) {
      throw new Error(
        "Unsupported Builder MDX component: <empty-block>. Only an attribute-free, self-closing Content editor sentinel can be omitted.",
      );
    }
    if (child.type === "code") {
      blocks.push(freshCodeBlock(child, raw));
      continue;
    }
    const splitBlocks = nodeBlocksWithStandaloneImages(body, child);
    if (splitBlocks) {
      blocks.push(...splitBlocks);
      continue;
    }
    const imageBlock = freshImageBlock(raw);
    if (imageBlock) {
      blocks.push(imageBlock);
      continue;
    }
    blocks.push(freshTextBlock(raw));
  }
  return blocks;
}

export async function builderMdxToBuilderBlocks(args: {
  path: string;
  source: string;
  sidecars: Record<string, string>;
}): Promise<BuilderBlocksFromMdxResult> {
  const mdx = parseBuilderMdxFile(args.path, args.source);
  const blocks = await builderMdxBodyToBuilderBlocks(mdx.body, args.sidecars);
  const blocksHash = builderBlocksHash(blocks);
  const sourceHash = stableHash({
    model: mdx.metadata.model,
    entryId: mdx.metadata.entryId,
    lastUpdated: mdx.metadata.lastUpdated,
    blocksHash,
  });
  return {
    metadata: mdx.metadata,
    blocks,
    blocksHash,
    sourceHash,
    warnings: [],
  };
}

const HTML_ENTITY_TEXT: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
};

function decodeHtmlEntities(value: string) {
  return value.replace(
    /&(nbsp|amp|lt|gt|quot|#39);/g,
    (entity, name: string) => HTML_ENTITY_TEXT[name] ?? entity,
  );
}

function stripHtml(value: string) {
  return decodeHtmlEntities(value.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function inlineHtmlToMarkdown(value: string) {
  return decodeHtmlEntities(value)
    .replace(/<strong>([\s\S]*?)<\/strong>/gi, "**$1**")
    .replace(/<b>([\s\S]*?)<\/b>/gi, "**$1**")
    .replace(/<em>([\s\S]*?)<\/em>/gi, "_$1_")
    .replace(/<i>([\s\S]*?)<\/i>/gi, "_$1_")
    .replace(/<code>([\s\S]*?)<\/code>/gi, "`$1`")
    .replace(
      /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      "[$2]($1)",
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

interface HtmlListItem {
  html: string;
  children: HtmlList[];
}

interface HtmlList {
  type: "ul" | "ol";
  items: HtmlListItem[];
}

function parseHtmlList(value: string): HtmlList | null {
  const roots: HtmlList[] = [];
  const lists: HtmlList[] = [];
  const items: Array<HtmlListItem | null> = [];
  const tokenPattern = /<\/?(?:ul|ol|li)\b[^>]*>/gi;
  let cursor = 0;

  const appendText = (text: string) => {
    const item = items[items.length - 1];
    if (item) item.html += text;
  };

  for (const match of value.matchAll(tokenPattern)) {
    appendText(value.slice(cursor, match.index));
    cursor = (match.index ?? 0) + match[0].length;
    const closing = /^<\//.test(match[0]);
    const tag = match[0].match(/^<\/?(ul|ol|li)\b/i)?.[1]?.toLowerCase();
    if (!tag) continue;

    if ((tag === "ul" || tag === "ol") && !closing) {
      const list: HtmlList = { type: tag, items: [] };
      const parentItem = items[items.length - 1];
      if (parentItem) parentItem.children.push(list);
      else roots.push(list);
      lists.push(list);
      items.push(null);
      continue;
    }
    if ((tag === "ul" || tag === "ol") && closing) {
      if (lists[lists.length - 1]?.type !== tag) return null;
      lists.pop();
      items.pop();
      continue;
    }
    if (tag === "li" && !closing) {
      const list = lists[lists.length - 1];
      if (!list) return null;
      const item: HtmlListItem = { html: "", children: [] };
      list.items.push(item);
      items[items.length - 1] = item;
      continue;
    }
    if (tag === "li" && closing) {
      if (!items[items.length - 1]) return null;
      items[items.length - 1] = null;
    }
  }
  appendText(value.slice(cursor));
  if (lists.length || roots.length !== 1) return null;
  return roots[0];
}

function renderHtmlListMarkdown(list: HtmlList, depth = 0): string {
  return list.items
    .map((item, index) => {
      const indent = "    ".repeat(depth);
      const marker = list.type === "ol" ? `${index + 1}.` : "-";
      const body = inlineHtmlToMarkdown(item.html);
      const line = `${indent}${marker}${body ? ` ${body}` : ""}`;
      const children = item.children.map((child) =>
        renderHtmlListMarkdown(child, depth + 1),
      );
      return [line, ...children].join("\n");
    })
    .join("\n");
}

function replaceHtmlListsWithMarkdown(value: string) {
  const openingPattern = /<(ul|ol)\b[^>]*>/gi;
  const listTagPattern = /<\/?(ul|ol)\b[^>]*>/gi;
  let result = "";
  let cursor = 0;

  while (cursor < value.length) {
    openingPattern.lastIndex = cursor;
    const opening = openingPattern.exec(value);
    if (!opening) {
      result += value.slice(cursor);
      break;
    }
    result += value.slice(cursor, opening.index);
    listTagPattern.lastIndex = opening.index;
    let depth = 0;
    let end = -1;
    for (
      let tag = listTagPattern.exec(value);
      tag;
      tag = listTagPattern.exec(value)
    ) {
      depth += /^<\//.test(tag[0]) ? -1 : 1;
      if (depth === 0) {
        end = listTagPattern.lastIndex;
        break;
      }
    }
    if (end < 0) {
      result += value.slice(opening.index);
      break;
    }
    const source = value.slice(opening.index, end);
    const list = parseHtmlList(source);
    result += list ? `\n${renderHtmlListMarkdown(list)}\n` : source;
    cursor = end;
  }
  return result;
}

export function htmlToMarkdown(html: string) {
  let source = html.trim();
  if (!source) return "";
  source = replaceHtmlListsWithMarkdown(source)
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_match, body) => {
      const quote = htmlToMarkdown(body);
      return `\n${quote
        .split("\n")
        .map((line) => `> ${line}`.trimEnd())
        .join("\n")}\n`;
    })
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_match, level, body) => {
      return `\n${"#".repeat(Number(level))} ${inlineHtmlToMarkdown(body)}\n`;
    })
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_match, body) => {
      return `\n${inlineHtmlToMarkdown(body)}\n`;
    })
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_match, body) => {
      return `\n- ${inlineHtmlToMarkdown(body)}\n`;
    })
    .replace(/<\/?(ul|ol)[^>]*>/gi, "\n");
  return inlineHtmlToMarkdown(source)
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n\n");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const INLINE_LINK = /\[([^\]]+)\]\(([^)]+)\)/g;
const INLINE_HELD_PLACEHOLDER = /\uE000(\d+)\uE001|\uE002(\d+)\uE003/g;
const INLINE_HELD_MARKER = /[\uE000-\uE003]/;
const ESCAPABLE_MARKDOWN_CHARACTER =
  /^(?:&(?:amp|lt|gt|quot);|[!#$%'()*+,\-./:;=?@[\\\]^_`{|}~])/;
const CONTENT_INLINE_SPAN =
  /&lt;span((?:\s+(?:color|bg_color|underline)=&quot;[^&]*&quot;)*)\s*&gt;([\s\S]*?)&lt;\/span&gt;/g;

interface HeldInlineCode {
  html: string;
  source: string;
}

function backtickRunLength(value: string, start: number) {
  let end = start;
  while (value.charAt(end) === "`") end += 1;
  return end - start;
}

function closingBacktickRun(value: string, from: number, length: number) {
  for (let index = from; index < value.length; ) {
    const run = backtickRunLength(value, index);
    if (run === length) return index;
    index += Math.max(run, 1);
  }
  return -1;
}

function codeSpanText(value: string) {
  return value.length > 2 &&
    value.startsWith(" ") &&
    value.endsWith(" ") &&
    value.trim()
    ? value.slice(1, -1)
    : value;
}

function holdInlineCodeAndEscapes(value: string) {
  const code: HeldInlineCode[] = [];
  const escapes: string[] = [];
  let text = "";
  for (let index = 0; index < value.length; ) {
    const escaped =
      value.charAt(index) === "\\"
        ? ESCAPABLE_MARKDOWN_CHARACTER.exec(value.slice(index + 1))?.[0]
        : undefined;
    const character = value.charAt(index);
    if (INLINE_HELD_MARKER.test(character)) {
      escapes.push(character);
      text += `\uE002${escapes.length - 1}\uE003`;
      index += 1;
      continue;
    }
    if (escaped) {
      escapes.push(escaped);
      text += `\uE002${escapes.length - 1}\uE003`;
      index += escaped.length + 1;
      continue;
    }
    const run = backtickRunLength(value, index);
    if (run) {
      const close = closingBacktickRun(value, index + run, run);
      if (close === -1) {
        text += value.slice(index, index + run);
        index += run;
      } else {
        code.push({
          html: `<code>${codeSpanText(value.slice(index + run, close))}</code>`,
          source: value.slice(index, close + run),
        });
        text += `\uE000${code.length - 1}\uE001`;
        index = close + run;
      }
      continue;
    }
    text += value.charAt(index);
    index += 1;
  }
  return { text, code, escapes };
}

function restoreHeldInline(
  value: string,
  held: { code: readonly HeldInlineCode[]; escapes: readonly string[] },
  codePart: keyof HeldInlineCode,
) {
  return value.replace(
    INLINE_HELD_PLACEHOLDER,
    (_match, codeIndex: string | undefined, escapeIndex: string | undefined) =>
      codeIndex === undefined
        ? (itemAt(held.escapes, Number(escapeIndex)) ?? "")
        : (itemAt(held.code, Number(codeIndex))?.[codePart] ?? ""),
  );
}

function inlineMarkdownToHtml(
  value: string,
  options: { breaks?: boolean } = {},
) {
  const held = holdInlineCodeAndEscapes(escapeHtml(value));
  const linked = held.text.replace(
    INLINE_LINK,
    (_match, label: string, destination: string) =>
      `[${label}](${destination.replace(/[*_]/g, (mark) => `&#${mark.charCodeAt(0)};`)})`,
  );
  const html = (
    options.breaks ? linked.replace(/\s*&lt;br\s*\/&gt;\s*/gi, "<br>") : linked
  )
    .replace(CONTENT_INLINE_SPAN, (_match, attributes: string, inner: string) =>
      /\bunderline=&quot;true&quot;/.test(attributes)
        ? `<u>${inner}</u>`
        : inner,
    )
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, "<em>$1</em>")
    .replace(
      /(^|[^\p{L}\p{N}_])_([^_\s](?:[^_]*[^_\s])?)_(?![\p{L}\p{N}_])/gu,
      "$1<em>$2</em>",
    )
    .replace(/~~([^~\s](?:[^~]*[^~\s])?)~~/g, "<s>$1</s>")
    .replace(INLINE_LINK, (_match, label: string, destination: string) => {
      const href = restoreHeldInline(
        destination.trim(),
        held,
        "source",
      ).replace(/&#(42|95);/g, (_entity: string, code: string) =>
        String.fromCharCode(Number(code)),
      );
      const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(href);
      const hasSafeScheme = /^(?:https?:\/\/|mailto:|tel:)/i.test(href);
      const isNetworkPath = /^[\\/][\\/]/.test(href);
      const hasControlCharacter = /[\u0000-\u001f\u007f]/.test(href);
      const hasPlaceholder = /[\uE000-\uE003]/.test(href);
      if (
        !href ||
        isNetworkPath ||
        hasControlCharacter ||
        hasPlaceholder ||
        (hasScheme && !hasSafeScheme)
      ) {
        return label;
      }
      return `<a href="${href}">${label}</a>`;
    });
  return restoreHeldInline(html, held, "html");
}

type MarkdownListNode = {
  type: "ul" | "ol";
  value: string;
  children: MarkdownListNode[];
};

function builderTextInlineHtml(value: string | undefined) {
  return inlineMarkdownToHtml(value ?? "", { breaks: true });
}

function renderMarkdownListNodes(nodes: MarkdownListNode[]): string {
  const html: string[] = [];
  let list: { type: MarkdownListNode["type"]; items: string[] } | undefined;
  const closeList = () => {
    if (list) html.push(`<${list.type}>${list.items.join("")}</${list.type}>`);
  };
  for (const node of nodes) {
    if (list?.type !== node.type) {
      closeList();
      list = { type: node.type, items: [] };
    }
    list.items.push(
      `<li>${builderTextInlineHtml(node.value)}${renderMarkdownListNodes(node.children)}</li>`,
    );
  }
  closeList();
  return html.join("");
}

export function markdownToBuilderTextHtml(markdown: string) {
  const lines = markdown.trim().split(/\r?\n/);
  const html: string[] = [];
  let listItems: MarkdownListNode[] = [];
  let listStack: Array<{ indent: number; node: MarkdownListNode }> = [];
  const flushList = () => {
    if (!listItems.length) return;
    html.push(renderMarkdownListNodes(listItems));
    listItems = [];
    listStack = [];
  };
  const appendListItem = (
    type: "ul" | "ol",
    value: string,
    whitespace: string,
  ) => {
    const indent = Array.from(whitespace).reduce(
      (width, character) => width + (character === "\t" ? 2 : 1),
      0,
    );
    while (
      listStack.length &&
      listStack[listStack.length - 1].indent >= indent
    ) {
      listStack.pop();
    }
    const node: MarkdownListNode = { type, value, children: [] };
    const parent = listStack[listStack.length - 1]?.node;
    if (parent) parent.children.push(node);
    else listItems.push(node);
    listStack.push({ indent, node });
  };
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      continue;
    }
    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushList();
      const level = heading[1].length;
      html.push(`<h${level}>${builderTextInlineHtml(heading[2])}</h${level}>`);
      continue;
    }
    const quote = trimmed.match(/^>\s?(.*)$/);
    if (quote) {
      flushList();
      html.push(
        `<blockquote><p>${builderTextInlineHtml(quote[1])}</p></blockquote>`,
      );
      continue;
    }
    const unorderedList = line.match(/^(\s*)[-*]\s+(.+)$/);
    if (unorderedList) {
      appendListItem("ul", unorderedList[2], unorderedList[1]);
      continue;
    }
    const orderedList = line.match(/^(\s*)\d+\.\s+(.+)$/);
    if (orderedList) {
      appendListItem("ol", orderedList[2], orderedList[1]);
      continue;
    }
    flushList();
    html.push(`<p>${builderTextInlineHtml(trimmed)}</p>`);
  }
  flushList();
  return html.join("\n");
}
