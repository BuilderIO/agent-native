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

export async function recordFrameElementEdits(
  tx: Tx,
  input: {
    designId: string;
    frameId: string;
    before: string;
    after: string;
  },
): Promise<void> {
  if (input.before === input.after) return;
  const targets = changedFrameTargets(input.before, input.after);
  if (targets.length === 0) return;
  const editedAt = new Date().toISOString();
  const editedBy = currentEditor();
  await tx.insert(schema.designFrameElementEdits).values(
    targets.map((target) => ({
      id: nanoid(),
      designId: input.designId,
      frameId: input.frameId,
      target,
      editedBy,
      editedAt,
    })),
  );
}
