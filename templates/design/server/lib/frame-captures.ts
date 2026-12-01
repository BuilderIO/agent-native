import { createHash } from "node:crypto";

import { uploadFile } from "@agent-native/core/file-upload";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { nanoid } from "nanoid";

import type {
  AppFrameCapture,
  CapturedElement,
  FrameCaptureScope,
  FrameLocation,
} from "../../shared/app-frames.js";
import { itemAt } from "../../shared/item-at.js";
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
      currentCaptureId: current.id,
      earlierCaptureIds: earlier.map((row) => row.id),
    },
  };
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

const DATA_URL_RE =
  /data:([\w.+-]+\/[\w.+-]+)?(?:;[\w-]+=[^;,"'()\s]+)*(;base64)?,([^"'()\s&]*)/g;
const UPLOAD_CONCURRENCY = 6;

export class CaptureFileStorageUnavailableError extends Error {}

function decodeDataUrl(match: RegExpExecArray): {
  mimeType: string;
  data: Buffer;
} {
  const mimeType = itemAt(match, 1);
  const base64 = itemAt(match, 2);
  const payload = itemAt(match, 3);
  if (payload === undefined) {
    throw new Error("A matched data URL always has a payload group");
  }
  return {
    mimeType: mimeType || "application/octet-stream",
    data: base64
      ? Buffer.from(payload, "base64")
      : Buffer.from(decodeURIComponent(payload), "utf8"),
  };
}

export async function moveDataUrlsToFiles(
  html: string,
  ownerEmail: string,
): Promise<string> {
  const found = new Map<string, { mimeType: string; data: Buffer }>();
  for (const match of html.matchAll(DATA_URL_RE)) {
    if (!found.has(match[0])) found.set(match[0], decodeDataUrl(match));
  }
  const pending = [...found];
  const uploaded: Array<[dataUrl: string, url: string]> = [];
  for (let start = 0; start < pending.length; start += UPLOAD_CONCURRENCY) {
    const batch = pending.slice(start, start + UPLOAD_CONCURRENCY);
    for (const entry of await Promise.all(batch.map(uploadDataUrl(ownerEmail))))
      uploaded.push(entry);
  }
  uploaded.sort(([a], [b]) => b.length - a.length);
  return uploaded.reduce(
    (result, [dataUrl, url]) => result.split(dataUrl).join(url),
    html,
  );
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
