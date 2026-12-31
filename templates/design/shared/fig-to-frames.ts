import { utf8ByteLength } from "./fig-bytes.js";
import {
  assertSafeDecodedFigDocument,
  decodeFig,
  type DecodedFig,
  type DecodedFigImage,
} from "./fig-file-decoder.js";
import { SERVER_FIG_LIMITS, type FigImportLimits } from "./fig-file-limits.js";
import {
  collectTopLevelFrames,
  guidKey,
  imageRefUrl,
  imageSizeFromUnknownBytes,
  renderHtmlTemplates,
  type FigImportSkipCounts,
  type FigNode,
  type SkippedRenderFrame,
} from "./fig-file-to-html.js";
import { wrapLoosePictures } from "./fig-loose-layers.js";
import {
  MAX_FIG_FILE_FRAME_HTML_BYTES,
  MAX_FIG_FRAME_HTML_BYTES,
} from "./import-limits.js";
import type { ImportedDesignFile } from "./imported-design-file.js";

const YIELD_AFTER_MS = 16;

export function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
export { MAX_FIG_FILE_FRAME_HTML_BYTES, MAX_FIG_FRAME_HTML_BYTES };
const IMAGE_UPLOAD_CONCURRENCY = 4;
const MAX_DURABLE_IMAGE_URL_CHARS = 2_048;

export interface FigFileImportResult {
  files: ImportedDesignFile[];
  warnings: string[];
  skippedFrames: SkippedRenderFrame[];
  skippedLayers: string[];
  cleanup?: () => Promise<number>;
  finalize?: () => Promise<number>;
  stats: {
    sourceKind: "fig-upload";
    format: "kiwi" | "zip";
    version?: number;
    pageCount: number;
    frameCount: number;
    nodeCount: number;
    imageCount: number;
    uploadedImageCount: number;
    omittedImageCount: number;
    approximatedNodeCount: number;
    unresolvedImageRefCount: number;
    skipCounts: FigImportSkipCounts;
  };
}

export interface FigImportPageSummary {
  id: string;
  name: string;
  frameCount: number;
}

export interface FigImportSummary {
  pageCount: number;
  frameCount: number;
  nodeCount: number;
  imageCount: number;
  /** Pages that contain at least one importable top-level frame. */
  pages: FigImportPageSummary[];
}

export type ImageUploader = (input: {
  data: Uint8Array;
  filename: string;
  mimeType: string;
  ownerEmail: string;
  recordAsset?: boolean;
  stableUrl?: boolean;
}) => Promise<{
  url?: string;
  cleanup?: () => Promise<boolean>;
  finalize?: () => Promise<boolean>;
} | null>;

export type HtmlNormalizer = (content: string, sourceLabel: string) => string;

function mimeTypeForImage(image: DecodedFigImage): string {
  if (image.ext === "jpg") return "image/jpeg";
  if (image.ext === "png") return "image/png";
  if (image.ext === "webp") return "image/webp";
  if (image.ext === "gif") return "image/gif";
  return "application/octet-stream";
}

function nodeChangesFromDocument(
  document: unknown,
  decodeError: string | undefined,
  limits: FigImportLimits,
): unknown[] {
  if (!document || typeof document !== "object") {
    const detail = decodeError ? ` Decode detail: ${decodeError}.` : "";
    throw new Error(
      `This .fig file could not be decoded.${detail} The schema format may have changed since this file was saved, or the file may be a newer Figma version. Try: (1) copy the frame in Figma and paste directly onto the Design canvas — no API quota needed, or (2) use a Figma frame link to import via the API.`,
    );
  }
  const nodeChanges = (document as { nodeChanges?: unknown }).nodeChanges;
  if (!Array.isArray(nodeChanges)) {
    throw new Error(
      "This .fig file decoded but does not contain editable node data. Copy the frame in Figma and paste onto the canvas, or use a Figma frame link to import via the API.",
    );
  }
  if (nodeChanges.length > limits.nodes) {
    throw new Error(
      `.fig document has too many nodes (max ${limits.nodes.toLocaleString("en-US")}).`,
    );
  }
  return nodeChanges;
}

export function inspectDecodedFig(
  decoded: DecodedFig,
  limits: FigImportLimits = SERVER_FIG_LIMITS,
): FigImportSummary {
  assertSafeDecodedFigDocument(decoded.document, limits);
  const nodeChanges = nodeChangesFromDocument(
    decoded.document,
    decoded.decodeError,
    limits,
  ) as FigNode[];
  assertEmbeddedImageBudget(decoded.images, limits);

  const importedNodes = wrapLoosePictures(nodeChanges, limits.frames);
  const childrenOf = new Map<string, FigNode[]>();
  for (const node of importedNodes) {
    const parentKey = guidKey(node.parentIndex?.guid);
    if (!parentKey) continue;
    const children = childrenOf.get(parentKey) ?? [];
    children.push(node);
    childrenOf.set(parentKey, children);
  }

  const documentNode = nodeChanges.find((node) => node.type === "DOCUMENT");
  const pages = (
    documentNode ? (childrenOf.get(guidKey(documentNode.guid)) ?? []) : []
  ).filter((node) => node.type === "CANVAS" && !node.internalOnly);
  const pageSummaries = pages
    .map((page, pageIndex) => ({
      id: guidKey(page.guid),
      name: page.name ?? `Page ${pageIndex + 1}`,
      frameCount: collectTopLevelFrames(page, childrenOf, limits.renderedNodes)
        .length,
    }))
    .filter((page) => page.frameCount > 0);

  return {
    pageCount: pages.length,
    frameCount: pageSummaries.reduce((sum, page) => sum + page.frameCount, 0),
    nodeCount: nodeChanges.length,
    imageCount: decoded.images.length,
    pages: pageSummaries,
  };
}

async function uploadEmbeddedImages(
  images: DecodedFigImage[],
  ownerEmail: string,
  uploader: ImageUploader,
  limits: FigImportLimits,
): Promise<{
  imageMap: Map<string, string>;
  uploaded: number;
  omitted: number;
  warnings: string[];
  cleanup: () => Promise<number>;
  finalize: () => Promise<number>;
  /** Deletes uploads whose hash is not in `keep`; they are no longer finalized. */
  releaseUnused: (keep: ReadonlySet<string>) => Promise<number>;
}> {
  assertEmbeddedImageBudget(images, limits);

  const imageMap = new Map<string, string>();
  let omitted = 0;
  let storageUnavailable = false;
  let uploads: Array<{
    hash: string;
    cleanup?: () => Promise<boolean>;
    finalize?: () => Promise<boolean>;
  }> = [];

  for (
    let offset = 0;
    offset < images.length;
    offset += IMAGE_UPLOAD_CONCURRENCY
  ) {
    const batch = images.slice(offset, offset + IMAGE_UPLOAD_CONCURRENCY);
    if (storageUnavailable) {
      omitted += batch.length;
      continue;
    }
    await Promise.all(
      batch.map(async (image) => {
        try {
          const uploaded = await uploader({
            data: image.bytes,
            filename: `figma-${image.hash}.${image.ext}`,
            mimeType: mimeTypeForImage(image),
            ownerEmail,
            recordAsset: false,
            stableUrl: true,
          });
          if (uploaded?.cleanup || uploaded?.finalize) {
            uploads.push({
              hash: image.hash,
              cleanup: uploaded.cleanup,
              finalize: uploaded.finalize,
            });
          }
          if (!uploaded?.url) {
            storageUnavailable = true;
            omitted += 1;
            return;
          }
          if (uploaded.url.length > MAX_DURABLE_IMAGE_URL_CHARS) {
            storageUnavailable = true;
            omitted += 1;
            return;
          }
          imageMap.set(image.hash, uploaded.url);
        } catch {
          storageUnavailable = true;
          omitted += 1;
        }
      }),
    );
  }

  return {
    imageMap,
    uploaded: imageMap.size,
    omitted,
    warnings: [],
    cleanup: () => settleUploadActions(uploads.map((u) => u.cleanup)),
    finalize: () => settleUploadActions(uploads.map((u) => u.finalize)),
    releaseUnused: (keep) => {
      const unused = uploads.filter((u) => !keep.has(u.hash));
      uploads = uploads.filter((u) => keep.has(u.hash));
      return settleUploadActions(unused.map((u) => u.cleanup));
    },
  };
}

async function settleUploadActions(
  actions: Array<(() => Promise<boolean>) | undefined>,
): Promise<number> {
  const results = await Promise.allSettled(
    actions.flatMap((action) => (action ? [action()] : [])),
  );
  return results.filter(
    (result) => result.status === "rejected" || !result.value,
  ).length;
}

function withCleanupFailures(message: string, failures: number): string {
  if (failures === 0) return message;
  return `${message} Storage cleanup failed for ${failures} uploaded image${failures === 1 ? "" : "s"}.`;
}

export function assertEmbeddedImageBudget(
  images: DecodedFigImage[],
  limits: FigImportLimits = SERVER_FIG_LIMITS,
): void {
  if (images.length > limits.images) {
    throw new Error(
      `.fig document has too many embedded images (max ${limits.images.toLocaleString("en-US")}).`,
    );
  }
  const totalImageBytes = images.reduce(
    (total, image) => total + image.bytes.byteLength,
    0,
  );
  if (totalImageBytes > limits.imageBytes) {
    throw new Error(
      `.fig document has too much embedded image data (max ${Math.round(limits.imageBytes / 1024 / 1024)} MB).`,
    );
  }
}

export interface RenderedFigImportFrame {
  html: string;
  htmlBytes: number;
  filename: string;
  pageName: string;
  frameName: string;
  width?: number;
  height?: number;
  x?: number;
  y?: number;
}

export interface RenderedFigImport {
  format: DecodedFig["format"];
  version?: number;
  pageCount: number;
  nodeCount: number;
  imageCount: number;
  approximatedNodeCount: number;
  unresolvedImageRefCount: number;
  skipCounts: FigImportSkipCounts;
  frames: RenderedFigImportFrame[];
  skippedFrames: SkippedRenderFrame[];
  skippedLayers: string[];
  imagePlaceholderPrefix: string;
  images: Array<DecodedFigImage & { placeholder: string }>;
}

function imageUrlInStyleAttr(url: string): string {
  return imageRefUrl(url)
    .replace(/'/g, "%27")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/\n/g, "&#10;");
}

function placeholderPattern(prefix: string): RegExp {
  return new RegExp(`${prefix.replace(/[.]/g, "\\.")}\\d+\\.img`, "g");
}

export function renderFigImport(
  decoded: DecodedFig,
  options: {
    maxFrameHtmlBytes?: number;
    selection?: ReadonlySet<string>;
    limits?: FigImportLimits;
    /** Pictures the file holds but this import leaves out; never "missing". */
    omittedImageHashes?: ReadonlySet<string>;
  } = {},
): RenderedFigImport {
  const maxFrameHtmlBytes =
    options.maxFrameHtmlBytes ?? MAX_FIG_FILE_FRAME_HTML_BYTES;
  const limits = options.limits ?? SERVER_FIG_LIMITS;
  assertSafeDecodedFigDocument(decoded.document, limits);
  const nodeChanges = nodeChangesFromDocument(
    decoded.document,
    decoded.decodeError,
    limits,
  ) as FigNode[];
  assertEmbeddedImageBudget(decoded.images, limits);

  const selection =
    options.selection && options.selection.size > 0
      ? new Set(options.selection)
      : undefined;
  const imagePlaceholderPrefix = `https://fig-image.invalid/${Math.random()
    .toString(36)
    .slice(2)}/`;
  const placeholders = decoded.images.map(
    (_, index) => `${imagePlaceholderPrefix}${index}.img`,
  );
  const imageSizes = new Map<string, { width: number; height: number }>();
  for (const image of decoded.images) {
    const size = imageSizeFromUnknownBytes(image.bytes);
    if (size && size.width > 0 && size.height > 0)
      imageSizes.set(image.hash, size);
  }
  const document = {
    ...(decoded.document as object),
    nodeChanges: wrapLoosePictures(nodeChanges, limits.frames),
  };
  const rendered = renderHtmlTemplates(document, {
    imageMap: new Map(
      decoded.images.map((image, index) => [image.hash, placeholders[index]!]),
    ),
    imageSizes,
    missingImageUrl: "about:blank",
    trackUnresolvedImageRefs: true,
    ...(selection ? { selection } : {}),
    maxFrames: limits.frames,
    maxRenderedNodes: limits.renderedNodes,
    maxFrameOutputBytes: maxFrameHtmlBytes,
    maxTotalOutputBytes: limits.totalHtmlBytes,
    skipOversizedFrames: true,
  });
  const skippedFrames = [...rendered.skippedFrames];

  const pattern = placeholderPattern(imagePlaceholderPrefix);
  const referenced = new Set<string>();
  let minTotalBytes = 0;
  const frames: RenderedFigImportFrame[] = [];
  for (const frame of rendered.frames) {
    const htmlBytes = utf8ByteLength(frame.html);
    let minBytes = htmlBytes;
    const framePlaceholders: string[] = [];
    for (const [placeholder] of frame.html.matchAll(pattern)) {
      framePlaceholders.push(placeholder);
      minBytes -= placeholder.length;
    }
    if (minBytes > maxFrameHtmlBytes) {
      skippedFrames.push({
        pageName: frame.pageName,
        frameName: frame.frameName,
      });
      continue;
    }
    for (const placeholder of framePlaceholders) referenced.add(placeholder);
    minTotalBytes += minBytes;
    assertTotalHtmlBytes(minTotalBytes, limits);
    frames.push({
      html: frame.html,
      htmlBytes,
      filename: `${frame.pageDirName}-${frame.fileName}`,
      pageName: frame.pageName,
      frameName: frame.frameName,
      width: frame.width,
      height: frame.height,
      x: frame.x,
      y: frame.y,
    });
  }
  if (frames.length === 0 && skippedFrames.length > 0) {
    throw everyFrameTooComplexError(maxFrameHtmlBytes, skippedFrames);
  }
  assertFrameCount(frames.length, limits);

  return {
    format: decoded.format,
    version: decoded.version,
    pageCount: rendered.pageCount,
    nodeCount: nodeChanges.length,
    imageCount: decoded.images.length,
    approximatedNodeCount: rendered.approximatedNodes.length,
    unresolvedImageRefCount: [...(rendered.unresolvedImageRefs ?? [])].filter(
      (hash) => !options.omittedImageHashes?.has(hash),
    ).length,
    skippedLayers: rendered.skippedLayers,
    skipCounts: rendered.skipCounts,
    frames,
    skippedFrames,
    imagePlaceholderPrefix,
    images: decoded.images
      .map((image, index) => ({ ...image, placeholder: placeholders[index]! }))
      .filter((image) => referenced.has(image.placeholder)),
  };
}

export async function completeFigImport(
  rendered: RenderedFigImport,
  options: {
    originalName: string;
    ownerEmail: string;
    uploader: ImageUploader;
    normalizeHtml: HtmlNormalizer;
    maxFrameHtmlBytes?: number;
    limits?: FigImportLimits;
  },
): Promise<FigFileImportResult> {
  const maxFrameHtmlBytes =
    options.maxFrameHtmlBytes ?? MAX_FIG_FILE_FRAME_HTML_BYTES;
  const limits = options.limits ?? SERVER_FIG_LIMITS;
  let images: Awaited<ReturnType<typeof uploadEmbeddedImages>> | undefined;
  try {
    const uploadedImages = await uploadEmbeddedImages(
      rendered.images,
      options.ownerEmail,
      options.uploader,
      limits,
    );
    images = uploadedImages;
    if (uploadedImages.omitted > 0) {
      throw new Error(
        `${uploadedImages.omitted} embedded image${uploadedImages.omitted === 1 ? " was" : "s were"} omitted because file storage was unavailable or rejected the upload. No image bytes were stored in SQL.`,
      );
    }
    const urlsByPlaceholder = new Map<string, string>();
    const hashByPlaceholder = new Map<string, string>();
    for (const image of rendered.images) {
      hashByPlaceholder.set(image.placeholder, image.hash);
      const url = uploadedImages.imageMap.get(image.hash);
      if (url)
        urlsByPlaceholder.set(image.placeholder, imageUrlInStyleAttr(url));
    }
    const keptImageHashes = new Set<string>();
    const pattern = placeholderPattern(rendered.imagePlaceholderPrefix);

    let rawHtmlBytes = 0;
    let totalHtmlBytes = 0;
    const files: ImportedDesignFile[] = [];
    const skippedFrames = [...rendered.skippedFrames];
    let sliceStart = Date.now();
    for (const frame of rendered.frames) {
      // Browser imports run this on the main thread; yield between frames so
      // hundreds of MB of HTML do not freeze the tab.
      if (Date.now() - sliceStart > YIELD_AFTER_MS) {
        await yieldToEventLoop();
        sliceStart = Date.now();
      }
      let html = frame.html;
      let htmlBytes = frame.htmlBytes;
      const frameImageHashes: string[] = [];
      if (html.includes(rendered.imagePlaceholderPrefix)) {
        html = html.replace(pattern, (placeholder) => {
          const url = urlsByPlaceholder.get(placeholder);
          if (url === undefined) {
            throw new Error(
              `.fig frame "${frame.frameName}" references an embedded image that was not stored.`,
            );
          }
          frameImageHashes.push(hashByPlaceholder.get(placeholder)!);
          return url;
        });
        htmlBytes = utf8ByteLength(html);
      }
      const skip = () =>
        skippedFrames.push({
          pageName: frame.pageName,
          frameName: frame.frameName,
        });
      if (htmlBytes > maxFrameHtmlBytes) {
        skip();
        continue;
      }
      const content = options.normalizeHtml(
        html,
        `experimental .fig upload ${options.originalName}`,
      );
      const contentBytes =
        content === html ? htmlBytes : utf8ByteLength(content);
      if (contentBytes > maxFrameHtmlBytes) {
        skip();
        continue;
      }
      for (const hash of frameImageHashes) keptImageHashes.add(hash);
      rawHtmlBytes += htmlBytes;
      totalHtmlBytes += contentBytes;
      assertTotalHtmlBytes(Math.max(rawHtmlBytes, totalHtmlBytes), limits);
      files.push({
        filename: frame.filename,
        fileType: "html" as const,
        content,
        source: {
          sourceType: "fig-upload",
          originalName: options.originalName,
          figFormat: rendered.format,
          figVersion: rendered.version,
          figPageName: frame.pageName,
          figFrameName: frame.frameName,
          experimental: true,
        },
        preferredFrame: {
          title: frame.frameName,
          width: frame.width,
          height: frame.height,
        },
      });
    }
    if (files.length === 0 && skippedFrames.length > 0) {
      throw everyFrameTooComplexError(maxFrameHtmlBytes, skippedFrames);
    }

    const warnings = [...uploadedImages.warnings];
    if (skippedFrames.length > rendered.skippedFrames.length) {
      const releaseFailures =
        await uploadedImages.releaseUnused(keptImageHashes);
      if (releaseFailures > 0) {
        warnings.push(
          withCleanupFailures(
            "Some images were only used by skipped frames.",
            releaseFailures,
          ),
        );
      }
    }

    return {
      files,
      warnings,
      skippedFrames,
      skippedLayers: rendered.skippedLayers,
      cleanup: uploadedImages.cleanup,
      finalize: uploadedImages.finalize,
      stats: {
        sourceKind: "fig-upload",
        format: rendered.format,
        version: rendered.version,
        pageCount: rendered.pageCount,
        frameCount: rendered.frames.length,
        nodeCount: rendered.nodeCount,
        imageCount: rendered.imageCount,
        uploadedImageCount: uploadedImages.uploaded,
        omittedImageCount: uploadedImages.omitted,
        approximatedNodeCount: rendered.approximatedNodeCount,
        unresolvedImageRefCount: rendered.unresolvedImageRefCount,
        skipCounts: rendered.skipCounts,
      },
    };
  } catch (error) {
    const cleanupFailures = images ? await images.cleanup() : 0;
    if (cleanupFailures === 0) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(withCleanupFailures(message, cleanupFailures));
  }
}

export async function convertDecodedFigToEditableHtml(
  decoded: DecodedFig,
  options: {
    originalName: string;
    ownerEmail: string;
    uploader: ImageUploader;
    normalizeHtml: HtmlNormalizer;
    maxFrameHtmlBytes?: number;
    selection?: ReadonlySet<string>;
  },
): Promise<FigFileImportResult> {
  return completeFigImport(renderFigImport(decoded, options), options);
}

function assertFrameCount(frameCount: number, limits: FigImportLimits): void {
  if (frameCount === 0) {
    throw new Error(
      "No editable top-level frames were found in this .fig file.",
    );
  }
  if (frameCount > limits.frames) {
    throw new Error(
      `.fig document has too many top-level frames (max ${limits.frames}).`,
    );
  }
}

function everyFrameTooComplexError(
  maxFrameHtmlBytes: number,
  skippedFrames: SkippedRenderFrame[],
): Error {
  return new Error(
    `Every selected .fig frame is too complex to import (generated HTML exceeds ${Math.round(maxFrameHtmlBytes / 1024 / 1024)} MB per frame): ${skippedFrames.map((frame) => frame.frameName).join(", ")}.`,
  );
}

function assertTotalHtmlBytes(
  runningTotalBytes: number,
  limits: FigImportLimits,
): void {
  if (runningTotalBytes > limits.totalHtmlBytes) {
    throw new Error(
      `.fig import generated too much editable HTML (max ${Math.round(limits.totalHtmlBytes / 1024 / 1024)} MB).`,
    );
  }
}

export async function importFigFileToEditableHtml(options: {
  data: Uint8Array;
  originalName: string;
  ownerEmail: string;
  uploader: ImageUploader;
  normalizeHtml: HtmlNormalizer;
  maxFrameHtmlBytes?: number;
}): Promise<FigFileImportResult> {
  const decoded = decodeFig(options.data);
  return convertDecodedFigToEditableHtml(decoded, options);
}
