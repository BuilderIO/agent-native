import type { DbExec } from "@agent-native/core/db";
import { getRequestRunContext } from "@agent-native/core/server/request-context";
import { nanoid } from "nanoid";

import { changedFrameTargets } from "../../shared/frame-element-edits.js";
import type { getDb } from "../db/index.js";
import { schema } from "../db/index.js";

type Tx = Pick<ReturnType<typeof getDb>, "insert">;

/** `user`, or `agent:<runId>` for a save made inside an agent run. */
export function currentEditor(): string {
  const runId = getRequestRunContext()?.runId;
  return runId ? `agent:${runId}` : "user";
}

function frameElementEditRows(input: {
  designId: string;
  frameId: string;
  before: string;
  after: string;
}) {
  const editedAt = new Date().toISOString();
  const editedBy = currentEditor();
  return changedFrameTargets(input.before, input.after).map((target) => ({
    id: nanoid(),
    designId: input.designId,
    frameId: input.frameId,
    target,
    editedBy,
    editedAt,
  }));
}

export async function recordFrameElementEdits(
  tx: Tx,
  input: Parameters<typeof frameElementEditRows>[0],
): Promise<void> {
  const rows = frameElementEditRows(input);
  if (rows.length === 0) return;
  await tx.insert(schema.designFrameElementEdits).values(rows);
}

/** For callers inside a raw `DbExec` transaction, which has no query builder. */
export async function recordFrameElementEditsRaw(
  tx: DbExec,
  input: Parameters<typeof frameElementEditRows>[0],
): Promise<void> {
  const rows = frameElementEditRows(input);
  if (rows.length === 0) return;
  // raw-sql-ok: only "?" placeholders are interpolated; every value is bound.
  await tx.execute({
    sql: `INSERT INTO design_frame_element_edits (id, design_id, frame_id, target, edited_by, edited_at) VALUES ${rows.map(() => "(?, ?, ?, ?, ?, ?)").join(", ")}`,
    args: rows.flatMap((r) => [
      r.id,
      r.designId,
      r.frameId,
      r.target,
      r.editedBy,
      r.editedAt,
    ]),
  });
}
