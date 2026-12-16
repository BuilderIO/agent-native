import { createHash } from "node:crypto";

import { uploadFile } from "@agent-native/core/file-upload";
import { assertAccess } from "@agent-native/core/sharing";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { parse, serialize, type DefaultTreeAdapterTypes } from "parse5";

import type {
  AppFrameCapture,
  CapturedElement,
  FrameCaptureScope,
  FrameLocation,
} from "../../shared/app-frames.js";
import { itemAt } from "../../shared/item-at.js";
import { parseSrcset } from "../../shared/srcset.js";
import { getDb, schema } from "../db/index.js";

const MAX_EARLIER_CAPTURES = 50;

export interface FrameCaptureRead {
  capture: AppFrameCapture;
  html: string;
}

export async function readFrameCapture(
  designId: string,
  frameId: string,
): Promise<FrameCaptureRead | null> {
  await assertAccess("design", designId, "viewer");
  const forFrame = and(
    eq(schema.designFrameCaptures.designId, designId),
    eq(schema.designFrameCaptures.frameId, frameId),
  );
  const newestFirst = desc(schema.designFrameCaptures.capturedAt);
  const current = itemAt(
    await getDb()
      .select()
      .from(schema.designFrameCaptures)
      .where(forFrame)
      .orderBy(newestFirst)
      .limit(1),
    0,
  );
  if (!current) return null;
  const earlier = await getDb()
    .select({ id: schema.designFrameCaptures.id })
    .from(schema.designFrameCaptures)
    .where(forFrame)
    .orderBy(newestFirst)
    .offset(1)
    .limit(MAX_EARLIER_CAPTURES);
  return {
    html: current.html,
    capture: {
      location: current.location,
      scope: current.scope,
      capturedAt: current.capturedAt,
      capturedAfterRunId: current.capturedAfterRunId,
      elements: current.elements,
      sourceScreenId: current.sourceScreenId ?? undefined,
      currentCaptureId: current.id,
      earlierCaptureIds: earlier.map((row) => row.id),
    },
  };
}

export async function newestCapturedFrameIds(
  designIds: string[],
): Promise<Map<string, string>> {
  if (designIds.length === 0) return new Map();
  const rows = await getDb()
    .selectDistinctOn([schema.designFrameCaptures.designId], {
      designId: schema.designFrameCaptures.designId,
      frameId: schema.designFrameCaptures.frameId,
    })
    .from(schema.designFrameCaptures)
    .where(inArray(schema.designFrameCaptures.designId, designIds))
    .orderBy(
      schema.designFrameCaptures.designId,
      desc(schema.designFrameCaptures.capturedAt),
    )
    .limit(designIds.length);
  return new Map(rows.map((row) => [row.designId, row.frameId]));
}

export async function hasFrameCapture(designId: string): Promise<boolean> {
  const rows = await getDb()
    .select({ id: schema.designFrameCaptures.id })
    .from(schema.designFrameCaptures)
    .where(eq(schema.designFrameCaptures.designId, designId))
    .limit(1);
  return rows.length > 0;
}

async function latestFinishedRunId(designId: string): Promise<string | null> {
  const run = itemAt(
    await getDb()
      .select({ id: schema.designAppRuns.id })
      .from(schema.designAppRuns)
      .where(
        and(
          eq(schema.designAppRuns.designId, designId),
          isNotNull(schema.designAppRuns.finishedAt),
        ),
      )
      .orderBy(desc(schema.designAppRuns.finishedAt))
      .limit(1),
    0,
  );
  return run ? run.id : null;
}

export async function saveFrameCapture(input: {
  designId: string;
  frameId: string;
  html: string;
  elements: Record<string, CapturedElement>;
  location: FrameLocation;
  scope: FrameCaptureScope;
  capturedBy: string;
  sourceScreenId?: string;
}): Promise<AppFrameCapture> {
  const row = {
    ...input,
    id: nanoid(),
    capturedAt: new Date().toISOString(),
    capturedAfterRunId: await latestFinishedRunId(input.designId),
  };
  await getDb().insert(schema.designFrameCaptures).values(row);
  const read = await readFrameCapture(input.designId, input.frameId);
  if (read?.capture.currentCaptureId !== row.id) {
    throw new Error("The frame capture was not saved");
  }
  return read.capture;
}

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

const UPLOAD_CONCURRENCY = 6;
const CSS_DATA_URL_RE =
  /url\(\s*(?:"(data:[^"]*)"|'(data:[^']*)'|(data:[^)\s"']*))\s*\)/gi;
const URL_ATTRIBUTES = new Set(["src", "poster"]);
const SVG_HREF_ELEMENTS = new Set(["image", "use", "feimage"]);
const STORABLE_MIME_RE = /^(?:image|font)\/|^application\/(?:x-)?font-/i;

export class CaptureFileStorageUnavailableError extends Error {}
export class CaptureResourceTypeRefusedError extends Error {}

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function eachElement(node: Node, visit: (element: Element) => void): void {
  if (isElement(node)) visit(node);
  if ("content" in node) eachElement(node.content, visit);
  if ("childNodes" in node) {
    for (const child of node.childNodes) eachElement(child, visit);
  }
}

function urlAttribute(element: Element, name: string): boolean {
  const attribute = name.replace(/^xlink:/, "");
  return (
    URL_ATTRIBUTES.has(attribute) ||
    (attribute === "href" && SVG_HREF_ELEMENTS.has(element.tagName))
  );
}

function rewriteDataUrls(
  document: Node,
  rewrite: (dataUrl: string) => string,
): void {
  const inCss = (css: string) =>
    css.replace(CSS_DATA_URL_RE, (whole: string, ...groups: unknown[]) => {
      const dataUrl = groups
        .slice(0, 3)
        .find((group): group is string => typeof group === "string");
      return dataUrl ? whole.replace(dataUrl, () => rewrite(dataUrl)) : whole;
    });
  eachElement(document, (element) => {
    for (const attr of element.attrs) {
      const value = attr.value.trim();
      if (attr.name === "style") attr.value = inCss(attr.value);
      else if (attr.name === "srcset" && value.includes("data:")) {
        attr.value = parseSrcset(attr.value)
          .map(({ url, descriptor }) =>
            [url.startsWith("data:") ? rewrite(url) : url, descriptor]
              .filter(Boolean)
              .join(" "),
          )
          .join(", ");
      } else if (
        urlAttribute(element, attr.name) &&
        value.startsWith("data:")
      ) {
        attr.value = rewrite(value);
      }
    }
    if (element.tagName === "style") {
      for (const child of element.childNodes) {
        if (child.nodeName === "#text" && "value" in child) {
          child.value = inCss(child.value);
        }
      }
    }
  });
}

function percentDecode(text: string): Buffer {
  return Buffer.concat(
    text
      .split(/(%[0-9A-Fa-f]{2})/)
      .map((part) =>
        /^%[0-9A-Fa-f]{2}$/.test(part)
          ? Buffer.from([parseInt(part.slice(1), 16)])
          : Buffer.from(part, "utf8"),
      ),
  );
}

function decodeDataUrl(dataUrl: string): { mimeType: string; data: Buffer } {
  const comma = dataUrl.indexOf(",");
  const header = dataUrl.slice("data:".length, comma < 0 ? undefined : comma);
  const payload = comma < 0 ? "" : dataUrl.slice(comma + 1);
  const [mimeType, ...params] = header.split(";");
  const base64 = params.some((param) => param.toLowerCase() === "base64");
  return {
    mimeType: mimeType || "text/plain",
    data: base64 ? Buffer.from(payload, "base64") : percentDecode(payload),
  };
}

export async function moveDataUrlsToFiles(
  html: string,
  ownerEmail: string,
): Promise<string> {
  const document = parse(html);
  const found = new Map<string, { mimeType: string; data: Buffer }>();
  rewriteDataUrls(document, (dataUrl) => {
    if (!found.has(dataUrl)) found.set(dataUrl, decodeDataUrl(dataUrl));
    return dataUrl;
  });
  if (found.size === 0) return html;
  for (const { mimeType } of found.values()) {
    if (!STORABLE_MIME_RE.test(mimeType)) {
      throw new CaptureResourceTypeRefusedError(
        `The captured page embeds a ${mimeType} resource; only images and fonts can be saved with a capture.`,
      );
    }
  }
  const pending = [...found];
  const uploaded = new Map<string, string>();
  for (let start = 0; start < pending.length; start += UPLOAD_CONCURRENCY) {
    const batch = pending.slice(start, start + UPLOAD_CONCURRENCY);
    for (const [dataUrl, url] of await Promise.all(
      batch.map(uploadDataUrl(ownerEmail)),
    )) {
      uploaded.set(dataUrl, url);
    }
  }
  rewriteDataUrls(document, (dataUrl) => {
    const url = uploaded.get(dataUrl);
    if (!url) throw new Error("Every collected data URL was uploaded above");
    return url;
  });
  return serialize(document);
}

function uploadDataUrl(ownerEmail: string) {
  return async ([dataUrl, { mimeType, data }]: [
    string,
    { mimeType: string; data: Buffer },
  ]): Promise<[string, string]> => {
    const hash = createHash("sha256").update(data).digest("hex");
    const subtype = mimeType.slice(mimeType.indexOf("/") + 1).split("+")[0];
    const result = await uploadFile({
      data,
      mimeType,
      filename: `capture-${hash.slice(0, 16)}.${subtype || "bin"}`,
      ownerEmail,
    });
    if (!result) {
      throw new CaptureFileStorageUnavailableError(
        "File storage is not configured, so captured images and fonts cannot be saved.",
      );
    }
    return [dataUrl, result.url];
  };
}
