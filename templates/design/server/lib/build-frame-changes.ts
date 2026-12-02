import { and, eq } from "drizzle-orm";

import {
  diffFrameAgainstCapture,
  type PendingChange,
} from "../../shared/pending-changes.js";
import { getDb, schema } from "../db/index.js";
import { readFrameCapture } from "./frame-captures.js";

const MAX_FRAMES = 50;

export async function collectPendingChanges(
  designId: string,
): Promise<PendingChange[]> {
  const frames = await getDb()
    .select({ id: schema.designFiles.id, content: schema.designFiles.content })
    .from(schema.designFiles)
    .where(
      and(
        eq(schema.designFiles.designId, designId),
        eq(schema.designFiles.fileType, "html"),
      ),
    )
    .limit(MAX_FRAMES);
  const changes: PendingChange[] = [];
  for (const frame of frames) {
    const baseline = await readFrameCapture(designId, frame.id);
    if (!baseline) continue;
    changes.push(
      ...diffFrameAgainstCapture(
        { id: frame.id, html: frame.content },
        { html: baseline.html, elements: baseline.capture.elements },
      ),
    );
  }
  return changes;
}

function elementTag(html: string): string {
  return /^<([a-z][a-z0-9-]*)/i.exec(html)?.[1] ?? "element";
}

export function describeChange(change: PendingChange): string {
  const { file, line, column } = change.anchor;
  const where = `${file}:${line}:${column}`;
  const reach =
    change.scope === "all-copies"
      ? "every copy of this element"
      : `copy ${change.scope.copyIndex + 1} only`;
  if (change.property === "remove") {
    return `${where}: remove this <${elementTag(change.before)}> (${reach})`;
  }
  if (change.property === "add") {
    return `${where}: add this inside it (${reach}): ${change.after}`;
  }
  return `${where}: ${change.property} ${JSON.stringify(change.before)} → ${JSON.stringify(change.after)} (${reach})`;
}

export function buildPrompt(changes: readonly PendingChange[]): string {
  return [
    "Apply these edits, made on captured screens of the running app, to the app's source. Change only the elements named and leave all other code as it is.",
    "",
    ...changes.map(
      (change, index) => `${index + 1}. ${describeChange(change)}`,
    ),
  ].join("\n");
}
