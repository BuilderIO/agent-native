import { defineAction, fail } from "@agent-native/core/action";
import { hydrateOwnedImageUrl } from "@agent-native/core/file-upload";
import {
  deleteStagedUploads,
  getStagedUploadReadUrl,
  getTransportCeilingBytes,
  isStagedUploadHandle,
  readStagedUpload,
  stageServerBytes,
  StagedUploadError,
} from "@agent-native/core/staged-upload";
import { imageSize } from "image-size";
import { parse as parseHtml } from "parse5";
import { z } from "zod";

import {
  importPlaywright,
  launchChromium,
} from "../server/lib/playwright-runtime.js";
import { degradeWideColorsInHtml } from "../shared/export-color-fallback.js";
import {
  EXPORT_EMBEDDED_IMAGE_MAX_PIXELS,
  EXPORT_RENDER_MAX_PIXELS,
  EXPORT_RENDER_MAX_SIDE,
  EXPORT_RESOURCE_KEY_PATTERN,
  EXPORT_RESOURCE_PLACEHOLDER_PREFIX,
  exportResourceKeyFromUrl,
  MAX_EXPORT_REQUEST_BYTES,
  MAX_EXPORT_RESOURCE_BYTES,
  MAX_EXPORT_RESOURCES,
  MAX_EXPORT_STREAMED_PNG_BYTES,
  MAX_EXPORT_TOTAL_BYTES,
  type ExportResourceReference,
} from "../shared/export-limits.js";
import { parseSrcset } from "../shared/srcset.js";

const MAX_RENDER_SIDE = EXPORT_RENDER_MAX_SIDE;
const MAX_RENDER_PIXELS = EXPORT_RENDER_MAX_PIXELS;
const MAX_RENDER_DURATION_MS = 45_000;
const MAX_DATA_IMAGE_PIXELS = EXPORT_EMBEDDED_IMAGE_MAX_PIXELS;
const MAX_DATA_RESOURCES = MAX_EXPORT_RESOURCES;
const RESOURCE_READ_CONCURRENCY = 4;
// ponytail: process-wide cap; add per-account admission if measured throughput needs it.
const MAX_CONCURRENT_RENDER_REQUESTS = 2;

type Browser = import("@playwright/test").Browser;
type BrowserContext = import("@playwright/test").BrowserContext;

class RenderDeadlineExceededError extends Error {}

class ChromiumUnavailableError extends Error {
  readonly cause: unknown;

  constructor(cause: unknown) {
    super("Chromium is unavailable for Design export.");
    this.name = "ChromiumUnavailableError";
    this.cause = cause;
  }
}

interface SharedBrowserEntry {
  promise: Promise<Browser>;
  browser?: Browser;
  activeRequests: number;
  closeWhenReady: boolean;
}

interface SharedBrowserLease {
  promise: Promise<Browser>;
  release: (abandoned: boolean) => void;
}

let sharedBrowser: SharedBrowserEntry | null = null;
let activeRenderRequests = 0;

function acquireRenderSlot(): () => void {
  if (activeRenderRequests >= MAX_CONCURRENT_RENDER_REQUESTS) {
    fail("PNG export renderer is busy.", {
      errorCode: "export_render_busy",
      statusCode: 503,
    });
  }
  activeRenderRequests += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeRenderRequests -= 1;
  };
}

function evictBrowser(entry: SharedBrowserEntry): void {
  if (sharedBrowser === entry) sharedBrowser = null;
}

function closeBrowserQuietly(browser: Browser): void {
  try {
    void browser.close().catch(() => {});
  } catch {
    // coercion-ok: Browser shutdown is best effort; it must not mask export outcome.
    // The browser may already be shutting down.
  }
}

function closeUnusedBrowser(entry: SharedBrowserEntry): void {
  if (entry.activeRequests > 0 || !entry.closeWhenReady || !entry.browser) {
    return;
  }
  entry.closeWhenReady = false;
  evictBrowser(entry);
  closeBrowserQuietly(entry.browser);
}

function acquireBrowser(): SharedBrowserLease {
  let entry = sharedBrowser;
  if (entry?.browser && !entry.browser.isConnected()) {
    evictBrowser(entry);
    entry = null;
  }
  if (!entry) {
    const nextEntry: SharedBrowserEntry = {
      promise: Promise.resolve().then(async () => {
        try {
          const playwright = await importPlaywright();
          const browser = await launchChromium(playwright.chromium);
          nextEntry.browser = browser;
          browser.on("disconnected", () => evictBrowser(nextEntry));
          closeUnusedBrowser(nextEntry);
          return browser;
        } catch (error) {
          evictBrowser(nextEntry);
          throw new ChromiumUnavailableError(error);
        }
      }),
      activeRequests: 0,
      closeWhenReady: false,
    };
    sharedBrowser = nextEntry;
    void nextEntry.promise.catch(() => {});
    entry = nextEntry;
  }

  entry.activeRequests += 1;
  entry.closeWhenReady = false;
  let released = false;
  return {
    promise: entry.promise,
    release(abandoned) {
      if (released) return;
      released = true;
      entry.activeRequests -= 1;
      if (abandoned) {
        entry.closeWhenReady = true;
        evictBrowser(entry);
      }
      closeUnusedBrowser(entry);
    },
  };
}

function assertRasterSize(width: number, height: number, scale: number): void {
  const rasterWidth = Math.ceil(width * scale);
  const rasterHeight = Math.ceil(height * scale);
  if (
    rasterWidth > MAX_RENDER_SIDE ||
    rasterHeight > MAX_RENDER_SIDE ||
    rasterWidth * rasterHeight > MAX_RENDER_PIXELS
  ) {
    fail("PNG export exceeds the maximum raster size.", {
      errorCode: "export_too_large",
      statusCode: 413,
    });
  }
}

function readPngDimensions(png: Buffer): { width: number; height: number } {
  if (
    png.length < 24 ||
    png[0] !== 0x89 ||
    png.toString("ascii", 1, 4) !== "PNG" ||
    png.toString("ascii", 12, 16) !== "IHDR"
  ) {
    // guard:allow-bare-error — invariant: Chromium screenshots must be valid PNGs.
    throw new Error("PNG export renderer returned an invalid image.");
  }
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

type SnapshotHtmlNode = {
  tagName?: string;
  attrs?: Array<{ name: string; value: string }>;
  childNodes?: SnapshotHtmlNode[];
  content?: { childNodes?: SnapshotHtmlNode[] };
  value?: string;
};

function addDataUrls(value: string, urls: Set<string>): void {
  const wholeValue = value.trim();
  if (wholeValue.toLowerCase().startsWith("data:")) {
    urls.add(dataUrlKey(wholeValue));
    if (urls.size > MAX_DATA_RESOURCES) {
      fail("PNG export contains too many embedded resources.", {
        errorCode: "export_too_large",
        statusCode: 413,
      });
    }
    return;
  }

  let quote: "'" | '"' | null = null;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === "\\") {
      index += 1;
      continue;
    }
    if (quote) {
      if (character === quote) quote = null;
    } else if (character === "'" || character === '"') {
      quote = character;
    } else if (value.slice(index, index + 5).toLowerCase() === "data:") {
      let end = index + 5;
      while (end < value.length) {
        const next = value[end];
        if (quote ? next === quote : /[\s"'()<>]/.test(next)) break;
        end += 1;
      }
      urls.add(dataUrlKey(value.slice(index, end)));
      index = end - 1;
      if (urls.size > MAX_DATA_RESOURCES) {
        fail("PNG export contains too many embedded resources.", {
          errorCode: "export_too_large",
          statusCode: 413,
        });
      }
    }
  }
}

function findSnapshotDataUrls(html: string): string[] {
  const urls = new Set<string>();
  const add = (value: string) => addDataUrls(value, urls);
  const stack = [parseHtml(html) as unknown as SnapshotHtmlNode];
  while (stack.length > 0) {
    const node = stack.pop()!;
    for (const attribute of node.attrs ?? []) {
      if (attribute.name.toLowerCase() === "srcset") {
        for (const candidate of parseSrcset(attribute.value))
          add(candidate.url);
      } else {
        add(attribute.value);
      }
    }
    if (node.tagName?.toLowerCase() === "style") {
      add((node.childNodes ?? []).map((child) => child.value ?? "").join(""));
    }
    stack.push(...(node.childNodes ?? []), ...(node.content?.childNodes ?? []));
  }
  return [...urls];
}

function dataUrlKey(url: string): string {
  const fragment = url.indexOf("#");
  const withoutFragment = fragment < 0 ? url : url.slice(0, fragment);
  const comma = withoutFragment.indexOf(",");
  if (comma < 0) return withoutFragment.toLowerCase();
  return `${withoutFragment.slice(0, comma).toLowerCase()}${withoutFragment.slice(comma)}`;
}

function decodeDataUrl(url: string): {
  mimeType: string;
  bytes: Buffer;
} | null {
  const comma = url.indexOf(",");
  if (!url.toLowerCase().startsWith("data:") || comma < 0) return null;
  const [mimeType, ...parameters] = url.slice(5, comma).split(";");
  const payload = url.slice(comma + 1);
  const isBase64 = parameters.some(
    (parameter) => parameter.toLowerCase() === "base64",
  );
  if (isBase64 && !/^[\da-z+/=_-]*$/i.test(payload)) return null;
  const bytes = isBase64
    ? Buffer.from(payload, "base64")
    : decodePercentEncodedBytes(payload);
  if (!bytes) return null;
  return { mimeType: (mimeType || "text/plain").toLowerCase(), bytes };
}

function decodePercentEncodedBytes(value: string): Buffer | null {
  const bytes = Buffer.allocUnsafe(Buffer.byteLength(value));
  let offset = 0;
  for (let index = 0; index < value.length; ) {
    if (value[index] === "%") {
      const byte = value.slice(index + 1, index + 3);
      if (!/^[\da-f]{2}$/i.test(byte)) return null;
      bytes[offset++] = Number.parseInt(byte, 16);
      index += 3;
      continue;
    }
    const codePoint = value.codePointAt(index)!;
    offset += Buffer.from(String.fromCodePoint(codePoint)).copy(bytes, offset);
    index += codePoint > 0xffff ? 2 : 1;
  }
  return bytes.subarray(0, offset);
}

function readImageDimensions(bytes: Buffer): {
  type?: string;
  width: number;
  height: number;
} | null {
  try {
    return imageSize(bytes);
  } catch {
    // coercion-ok: the caller turns missing dimensions into a typed export failure.
    return null;
  }
}

type ExportResource = { mimeType: string; bytes: Buffer };

function bareMimeType(mimeType: string): string {
  return (mimeType.split(";", 1)[0] ?? "").trim().toLowerCase();
}

function isFontMimeType(mimeType: string): boolean {
  return (
    mimeType.startsWith("font/") ||
    /^application\/(?:font-|x-font-|vnd\.ms-fontobject)/.test(mimeType)
  );
}

function createResourceValidator() {
  const safeDataUrls = new Set<string>();
  const seenDataUrls = new Set<string>();
  const pendingDataUrls: string[] = [];
  let totalBytes = 0;
  let totalImagePixels = 0;

  function checkResource({ mimeType, bytes }: ExportResource): boolean {
    if (bytes.byteLength > MAX_EXPORT_RESOURCE_BYTES) {
      fail(
        `PNG export contains a file over the ${MAX_EXPORT_RESOURCE_BYTES / 1024 / 1024} MB per-file limit.`,
        {
          errorCode: "export_file_too_large",
          statusCode: 413,
          details: { limitBytes: MAX_EXPORT_RESOURCE_BYTES },
        },
      );
    }
    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_EXPORT_TOTAL_BYTES) {
      fail(
        `PNG export resources exceed the ${MAX_EXPORT_TOTAL_BYTES / 1024 / 1024} MB total limit.`,
        { errorCode: "export_too_large", statusCode: 413 },
      );
    }
    const type = bareMimeType(mimeType);
    if (isFontMimeType(type)) return true;
    if (type === "text/css") {
      const nestedUrls = new Set<string>();
      addDataUrls(bytes.toString("utf8"), nestedUrls);
      pendingDataUrls.push(...nestedUrls);
      return true;
    }
    if (!type.startsWith("image/")) return false;

    const dimensions = readImageDimensions(bytes);
    const expectedType =
      type === "image/jpeg"
        ? "jpg"
        : type === "image/svg+xml"
          ? "svg"
          : type.slice("image/".length);
    if (
      !dimensions ||
      dimensions.type !== expectedType ||
      dimensions.width < 1 ||
      dimensions.height < 1 ||
      !Number.isSafeInteger(dimensions.width) ||
      !Number.isSafeInteger(dimensions.height)
    ) {
      fail(
        "PNG export snapshot contains an image format that cannot be safely checked.",
        {
          errorCode: "export_resources_unavailable",
          statusCode: 424,
        },
      );
    }
    const imagePixels = dimensions.width * dimensions.height;
    totalImagePixels += imagePixels;
    if (
      dimensions.width > MAX_RENDER_SIDE ||
      dimensions.height > MAX_RENDER_SIDE ||
      imagePixels > MAX_DATA_IMAGE_PIXELS ||
      totalImagePixels > MAX_DATA_IMAGE_PIXELS
    ) {
      fail(
        "PNG export contains embedded images over the 32 megapixel decode limit.",
        {
          errorCode: "export_too_large",
          statusCode: 413,
        },
      );
    }
    if (dimensions.type === "svg") {
      pendingDataUrls.push(...findSnapshotDataUrls(bytes.toString("utf8")));
    }
    return true;
  }

  return {
    addHtml(html: string): void {
      pendingDataUrls.push(...findSnapshotDataUrls(html));
    },
    addResource(resource: ExportResource): void {
      if (!checkResource(resource)) {
        fail("PNG export resource has a type the renderer cannot load.", {
          errorCode: "export_resources_unavailable",
          statusCode: 424,
        });
      }
    },
    safeDataUrls(): Set<string> {
      for (
        let url = pendingDataUrls.pop();
        url !== undefined;
        url = pendingDataUrls.pop()
      ) {
        const key = dataUrlKey(url);
        if (seenDataUrls.has(key)) continue;
        seenDataUrls.add(key);
        if (seenDataUrls.size > MAX_DATA_RESOURCES) {
          fail("PNG export contains too many embedded resources.", {
            errorCode: "export_too_large",
            statusCode: 413,
          });
        }
        const resource = decodeDataUrl(key);
        if (!resource) {
          fail("PNG export snapshot contains an invalid embedded resource.", {
            errorCode: "export_resources_unavailable",
            statusCode: 424,
          });
        }
        if (checkResource(resource)) safeDataUrls.add(key);
      }
      return safeDataUrls;
    },
  };
}

async function mapBounded<T, R>(
  items: readonly T[],
  map: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  const queue = items.map((item, index) => ({ item, index }));
  await Promise.all(
    Array.from(
      { length: Math.min(RESOURCE_READ_CONCURRENCY, items.length) },
      async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
          results[next.index] = await map(next.item);
        }
      },
    ),
  );
  return results;
}

async function resolveOwnedResources(
  references: readonly ExportResourceReference[],
): Promise<Map<string, ExportResource>> {
  const owned = references.filter(
    (reference): reference is { key: string; ownedUrl: string } =>
      "ownedUrl" in reference,
  );
  const results = await mapBounded(owned, async (reference) => ({
    key: reference.key,
    result: await hydrateOwnedImageUrl(reference.ownedUrl),
  }));
  const refusedKeys = results
    .filter(({ result }) => result.kind !== "hydrated")
    .map(({ key }) => key);
  if (refusedKeys.length > 0) {
    fail("PNG export storage could not read one or more uploaded images.", {
      errorCode: "export_owned_resource_refused",
      statusCode: 424,
      details: { refusedKeys },
    });
  }
  const resolved = new Map<string, ExportResource>();
  for (const { key, result } of results) {
    if (result.kind !== "hydrated") continue;
    resolved.set(key, {
      mimeType: result.mediaType,
      bytes: Buffer.from(
        result.dataUrl.slice(result.dataUrl.indexOf(",") + 1),
        "base64",
      ),
    });
  }
  return resolved;
}

function failStagedUpload(error: unknown): never {
  if (!(error instanceof StagedUploadError)) throw error;
  switch (error.kind) {
    case "storage_unavailable":
      fail("PNG export needs file storage to read staged uploads.", {
        errorCode: "export_storage_unavailable",
        statusCode: 503,
      });
    case "too_large":
      fail(
        `PNG export contains a file over the ${MAX_EXPORT_RESOURCE_BYTES / 1024 / 1024} MB per-file limit.`,
        {
          errorCode: "export_file_too_large",
          statusCode: 413,
          details: { limitBytes: MAX_EXPORT_RESOURCE_BYTES },
        },
      );
    case "quota_exceeded":
      fail("PNG export staged uploads exceed the storage quota.", {
        errorCode: "export_too_large",
        statusCode: 413,
      });
    case "expired":
    case "forbidden":
    case "hash_mismatch":
    case "incomplete":
    case "invalid_request":
    case "not_found":
      fail(`PNG export staged upload is unavailable (${error.kind}).`, {
        errorCode: "export_resources_unavailable",
        statusCode: 424,
      });
  }
}

async function resolveStagedResources(
  handles: ReadonlyArray<{ key: string; handle: string }>,
): Promise<Map<string, ExportResource>> {
  const results = await mapBounded(handles, async ({ key, handle }) => {
    try {
      const upload = await readStagedUpload(handle);
      return { key, mimeType: upload.mimeType, bytes: upload.bytes };
    } catch (error) {
      failStagedUpload(error);
    }
  });
  return new Map(
    results.map(({ key, mimeType, bytes }) => [key, { mimeType, bytes }]),
  );
}

async function resolveSnapshotHtml(
  inlineHtml: string | undefined,
  htmlHandle: string | undefined,
): Promise<string> {
  if ((inlineHtml === undefined) === (htmlHandle === undefined)) {
    fail("PNG export needs exactly one of html or htmlHandle.", {
      errorCode: "export_resources_unavailable",
      statusCode: 400,
    });
  }
  if (inlineHtml !== undefined) return inlineHtml;
  if (!isStagedUploadHandle(htmlHandle)) {
    fail("PNG export HTML handle is not a staged upload.", {
      errorCode: "export_resources_unavailable",
      statusCode: 400,
    });
  }
  let upload: Awaited<ReturnType<typeof readStagedUpload>>;
  try {
    upload = await readStagedUpload(htmlHandle);
  } catch (error) {
    failStagedUpload(error);
  }
  if (upload.mimeType.split(";")[0]?.trim() !== "text/html") {
    fail("PNG export HTML handle does not hold HTML.", {
      errorCode: "export_resources_unavailable",
      statusCode: 400,
    });
  }
  if (upload.byteLength > MAX_EXPORT_RESOURCE_BYTES) {
    fail("PNG export HTML is over the per-file limit.", {
      errorCode: "export_file_too_large",
      statusCode: 413,
      details: { limitBytes: MAX_EXPORT_RESOURCE_BYTES },
    });
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(upload.bytes);
  } catch {
    // coercion-ok: a decode failure becomes a typed 400, never a partial snapshot.
    fail("PNG export HTML is not valid UTF-8.", {
      errorCode: "export_resources_unavailable",
      statusCode: 400,
    });
  }
}

function streamPng(png: Buffer): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(png);
      controller.close();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function deliverPng(
  png: Buffer,
): Promise<Response | { downloadUrl: string; expiresAt: string }> {
  const ceiling = getTransportCeilingBytes();
  if (ceiling === null || png.byteLength <= ceiling) return streamPng(png);
  const canStream = png.byteLength <= MAX_EXPORT_STREAMED_PNG_BYTES;
  let handle: string;
  try {
    ({ handle } = await stageServerBytes(png, {
      purpose: "design-export-png",
      mimeType: "image/png",
    }));
  } catch (error) {
    if (!(error instanceof StagedUploadError)) throw error;
    if (error.kind === "quota_exceeded") {
      if (canStream) return streamPng(png);
      throw error;
    }
    if (error.kind !== "storage_unavailable") throw error;
    if (canStream) return streamPng(png);
    fail("PNG export needs file storage to return an image this large.", {
      errorCode: "export_storage_unavailable",
      statusCode: 503,
    });
  }
  const link = await getStagedUploadReadUrl(handle, {
    contentType: "image/png",
  });
  if (!link) {
    await deleteStagedUploads([handle]);
    if (canStream) return streamPng(png);
    fail("PNG export exceeds the maximum download size.", {
      errorCode: "export_too_large",
      statusCode: 413,
    });
  }
  return { downloadUrl: link.url, expiresAt: link.expiresAt };
}

export default defineAction({
  description: "Render a self-contained Design export snapshot as a PNG.",
  schema: z.object({
    html: z.string().min(1).optional(),
    htmlHandle: z.string().min(1).max(1024).optional(),
    width: z.number().int().min(1).max(MAX_RENDER_SIDE),
    height: z.number().int().min(1).max(MAX_RENDER_SIDE),
    scale: z.number().min(0.1).max(4),
    clip: z
      .object({
        x: z.number().min(0),
        y: z.number().min(0),
        width: z.number().min(1).max(MAX_RENDER_SIDE),
        height: z.number().min(1).max(MAX_RENDER_SIDE),
      })
      .optional(),
    resources: z
      .array(
        z.union([
          z
            .object({
              key: z.string().regex(EXPORT_RESOURCE_KEY_PATTERN),
              ownedUrl: z.string().url().max(4096),
            })
            .strict(),
          z
            .object({
              key: z.string().regex(EXPORT_RESOURCE_KEY_PATTERN),
              handle: z.string().min(1).max(1024),
            })
            .strict(),
        ]),
      )
      .max(MAX_DATA_RESOURCES)
      .optional(),
  }),
  readOnly: true,
  uiOnly: true,
  agentTool: false,
  maxBodyBytes: MAX_EXPORT_REQUEST_BYTES,
  http: { method: "POST" },
  run: async ({
    html: inlineHtml,
    htmlHandle,
    width,
    height,
    scale,
    clip,
    resources = [],
  }) => {
    assertRasterSize(width, height, scale);
    if (clip) assertRasterSize(clip.width, clip.height, scale);
    const html = await resolveSnapshotHtml(inlineHtml, htmlHandle);
    if (new Set(resources.map(({ key }) => key)).size !== resources.length) {
      fail("PNG export resource keys must be unique.", {
        errorCode: "export_resources_unavailable",
        statusCode: 400,
      });
    }
    const stagedHandles = resources.filter(
      (reference): reference is { key: string; handle: string } =>
        "handle" in reference,
    );
    if (!stagedHandles.every(({ handle }) => isStagedUploadHandle(handle))) {
      fail("PNG export resource handle is not a staged upload.", {
        errorCode: "export_resources_unavailable",
        statusCode: 400,
      });
    }

    const placeholderResources = await resolveOwnedResources(resources);
    for (const [key, resource] of await resolveStagedResources(stagedHandles)) {
      placeholderResources.set(key, resource);
    }
    const validator = createResourceValidator();
    validator.addHtml(html);
    for (const resource of placeholderResources.values()) {
      validator.addResource(resource);
    }
    const safeDataResources = validator.safeDataUrls();

    const releaseRenderSlot = acquireRenderSlot();
    const lease = acquireBrowser();
    let context: BrowserContext | undefined;
    let contextClose: Promise<void> | undefined;
    let timedOut = false;
    const closeContext = (): Promise<void> => {
      if (!context) return Promise.resolve();
      contextClose ??= context.close();
      return contextClose;
    };
    const throwIfTimedOut = (): void => {
      if (timedOut) throw new RenderDeadlineExceededError();
    };

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        timedOut = true;
        void closeContext().catch(() => {});
        lease.release(true);
        reject(new RenderDeadlineExceededError());
      }, MAX_RENDER_DURATION_MS);
    });

    const render = async (): Promise<
      Response | { downloadUrl: string; expiresAt: string }
    > => {
      let operationFailed = false;
      try {
        const browser = await lease.promise;
        throwIfTimedOut();

        context = await browser.newContext({
          viewport: { width, height },
          deviceScaleFactor: scale,
          javaScriptEnabled: false,
          serviceWorkers: "block",
        });
        if (timedOut) {
          void closeContext().catch(() => {});
          throw new RenderDeadlineExceededError();
        }

        const externalRequests: string[] = [];
        let rejectedDataRequests = 0;
        let unknownPlaceholderRequests = 0;
        await context.route("**/*", async (route) => {
          const url = route.request().url();
          if (url.startsWith(EXPORT_RESOURCE_PLACEHOLDER_PREFIX)) {
            const key = exportResourceKeyFromUrl(url);
            const resource = key ? placeholderResources.get(key) : undefined;
            if (!resource) {
              unknownPlaceholderRequests += 1;
              await route.abort("blockedbyclient");
              return;
            }
            await route.fulfill({
              status: 200,
              contentType: resource.mimeType,
              body: resource.bytes,
              headers: {
                "Access-Control-Allow-Origin": "*",
                "Cache-Control": "no-store",
              },
            });
            return;
          }
          if (url.toLowerCase().startsWith("data:")) {
            if (!safeDataResources.has(dataUrlKey(url))) {
              rejectedDataRequests += 1;
              await route.abort("blockedbyclient");
              return;
            }
            await route.continue();
            return;
          }
          if (url === "about:blank") {
            await route.continue();
            return;
          }
          externalRequests.push(url);
          await route.abort("blockedbyclient");
        });
        await context.routeWebSocket("**/*", () => {});
        throwIfTimedOut();

        const page = await context.newPage();
        await page.setContent(degradeWideColorsInHtml(html), {
          waitUntil: "load",
        });
        throwIfTimedOut();
        await page.evaluate(async () => {
          await Promise.race([
            document.fonts.ready,
            new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
          ]);
          await Promise.all(
            Array.from(document.images, (image) =>
              image.decode().catch(() => undefined),
            ),
          );
        });
        throwIfTimedOut();

        const missingResources = await page.evaluate(() => {
          const root = document.documentElement;
          return {
            marker: root.getAttribute(
              "data-agent-native-export-resource-failures",
            ),
            brokenImages: Array.from(document.images)
              .filter((image) => image.naturalWidth === 0)
              .map((image) => image.currentSrc || image.src),
            failedFonts: Array.from(document.fonts)
              .filter((font) => font.status === "error")
              .map((font) => font.family),
            loadingFonts: Array.from(document.fonts)
              .filter((font) => font.status === "loading")
              .map((font) => font.family),
          };
        });
        if (
          externalRequests.length > 0 ||
          missingResources.marker ||
          missingResources.brokenImages.length > 0 ||
          missingResources.failedFonts.length > 0 ||
          missingResources.loadingFonts.length > 0 ||
          rejectedDataRequests > 0 ||
          unknownPlaceholderRequests > 0
        ) {
          const failures = [
            `external=${externalRequests.length}`,
            `snapshot=${missingResources.marker ? 1 : 0}`,
            `images=${missingResources.brokenImages.length}`,
            `fonts=${missingResources.failedFonts.length}`,
            `loadingFonts=${missingResources.loadingFonts.length}`,
            `blockedDataResources=${rejectedDataRequests}`,
            `unknownPlaceholders=${unknownPlaceholderRequests}`,
          ].join(",");
          fail(
            `PNG export snapshot has resources that could not be rendered exactly (${failures}).`,
            { errorCode: "export_resources_unavailable", statusCode: 424 },
          );
        }

        const documentSize = await page.evaluate(() => ({
          width: Math.max(
            document.documentElement.scrollWidth,
            document.body?.scrollWidth ?? 0,
            window.innerWidth,
          ),
          height: Math.max(
            document.documentElement.scrollHeight,
            document.body?.scrollHeight ?? 0,
            window.innerHeight,
          ),
        }));
        assertRasterSize(
          clip?.width ?? documentSize.width,
          clip?.height ?? documentSize.height,
          scale,
        );
        throwIfTimedOut();

        const png = await page.screenshot({
          type: "png",
          fullPage: !clip,
          ...(clip ? { clip } : {}),
          animations: "disabled",
          omitBackground: true,
        });
        const dimensions = readPngDimensions(png);
        assertRasterSize(dimensions.width, dimensions.height, 1);
        return await deliverPng(png);
      } catch (error) {
        operationFailed = true;
        throw error;
      } finally {
        if (context) {
          try {
            await closeContext();
          } catch (error) {
            if (!operationFailed) throw error;
          }
        }
      }
    };

    const renderPromise = render();
    try {
      return await Promise.race([renderPromise, deadline]);
    } catch (error) {
      if (error instanceof RenderDeadlineExceededError) {
        fail("PNG export rendering timed out after 45 seconds.", {
          errorCode: "export_render_timeout",
          statusCode: 504,
        });
      }
      if (error instanceof ChromiumUnavailableError) {
        fail("Chromium is unavailable for Design export.", {
          errorCode: "export_chromium_unavailable",
          statusCode: 503,
        });
      }
      throw error;
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      lease.release(timedOut);
      if (timedOut) {
        void renderPromise.then(releaseRenderSlot, releaseRenderSlot);
      } else {
        releaseRenderSlot();
      }
    }
  },
});
