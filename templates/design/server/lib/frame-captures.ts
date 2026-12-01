import { and, desc, eq, isNotNull } from "drizzle-orm";
import { nanoid } from "nanoid";

import type {
  AppFrameCapture,
  CapturedElement,
  FrameCaptureScope,
  FrameLocation,
} from "../../shared/app-frames.js";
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
  const rows = await getDb()
    .select()
    .from(schema.designFrameCaptures)
    .where(
      and(
        eq(schema.designFrameCaptures.designId, designId),
        eq(schema.designFrameCaptures.frameId, frameId),
      ),
    )
    .orderBy(desc(schema.designFrameCaptures.capturedAt))
    .limit(MAX_EARLIER_CAPTURES + 1);
  const [current, ...earlier] = rows;
  if (!current) return null;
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
  const [run] = await getDb()
    .select({ id: schema.designAppRuns.id })
    .from(schema.designAppRuns)
    .where(
      and(
        eq(schema.designAppRuns.designId, designId),
        isNotNull(schema.designAppRuns.finishedAt),
      ),
    )
    .orderBy(desc(schema.designAppRuns.finishedAt))
    .limit(1);
  return run?.id ?? null;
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
