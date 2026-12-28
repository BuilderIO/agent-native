import { AsyncLocalStorage } from "node:async_hooks";

import { isAgentCaller } from "@agent-native/core";
import type { DbExec } from "@agent-native/core/db";
import { getRequestRunContext } from "@agent-native/core/server/request-context";
import { and, eq, gt } from "drizzle-orm";
import { nanoid } from "nanoid";
import { parseFragment, type DefaultTreeAdapterTypes as Tree } from "parse5";

import { changedFrameTargets } from "../../shared/frame-element-edits.js";
import { getDb, schema } from "../db/index.js";

type Tx = Pick<ReturnType<typeof getDb>, "insert">;

const externalAgentCall = new AsyncLocalStorage<true>();

/** Marks the rest of this action call's saves as the agent's when an MCP, A2A or CLI agent made it. */
export function markActionCaller(ctx: unknown) {
  if (isAgentCaller(ctx)) externalAgentCall.enterWith(true);
}

/** `user`, or `agent:<runId>` for a save made inside an agent run. */
export function currentEditor(): string {
  const runId = getRequestRunContext()?.runId;
  if (runId) return `agent:${runId}`;
  return externalAgentCall.getStore() ? "agent:external" : "user";
}

/** False for the editor's own saves, which reach the same actions with a run context but no agent. */
export function isAgentWrite(): boolean {
  return currentEditor() !== "user";
}

const EXTERNAL_WRITE_WINDOW_MS = 5 * 60_000;

/** MCP and A2A callers get no turn checkpoint, so they are protected against edits from the last few minutes. */
export function agentWriteWindowStart(turnStart: string | undefined): string {
  return (
    turnStart ?? new Date(Date.now() - EXTERNAL_WRITE_WINDOW_MS).toISOString()
  );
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

// PostgreSQL caps a statement at 65535 bound values; 6 per row.
const INSERT_CHUNK = 1000;

function* chunked<T>(rows: T[]): Generator<T[]> {
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    yield rows.slice(i, i + INSERT_CHUNK);
  }
}

export async function recordFrameElementEdits(
  tx: Tx,
  input: Parameters<typeof frameElementEditRows>[0],
): Promise<void> {
  const rows = frameElementEditRows(input);
  if (rows.length === 0) return;
  for (const chunk of chunked(rows)) {
    await tx.insert(schema.designFrameElementEdits).values(chunk);
  }
}

/** For callers inside a raw `DbExec` transaction, which has no query builder. */
export async function recordFrameElementEditsRaw(
  tx: DbExec,
  input: Parameters<typeof frameElementEditRows>[0],
): Promise<void> {
  const rows = frameElementEditRows(input);
  if (rows.length === 0) return;
  for (const chunk of chunked(rows)) {
    // raw-sql-ok: only "?" placeholders are interpolated; every value is bound.
    await tx.execute({
      sql: `INSERT INTO design_frame_element_edits (id, design_id, frame_id, target, edited_by, edited_at) VALUES ${chunk.map(() => "(?, ?, ?, ?, ?, ?)").join(", ")}`,
      args: chunk.flatMap((r) => [
        r.id,
        r.designId,
        r.frameId,
        r.target,
        r.editedBy,
        r.editedAt,
      ]),
    });
  }
}

export interface SkippedAgentTarget {
  target: string;
  /** Opening tag of the element as the user left it. */
  userValue: string;
}

function elementSpans(html: string): Map<string, [number, number, number]> {
  const out = new Map<string, [number, number, number]>();
  const walk = (parent: Tree.ParentNode) => {
    for (const node of parent.childNodes) {
      if (!("tagName" in node)) continue;
      const id = node.attrs.find(
        (a) => a.name === "data-agent-native-node-id",
      )?.value;
      const loc = node.sourceCodeLocation;
      if (id && loc?.startTag) {
        out.set(id, [loc.startOffset, loc.endOffset, loc.startTag.endOffset]);
      }
      walk("content" in node ? node.content : node);
    }
  };
  walk(parseFragment(html, { sourceCodeLocationInfo: true }));
  return out;
}

/** Elements the user changed in a frame since `since`. */
export async function userTouchedElements(
  designId: string,
  frameId: string,
  since: string,
): Promise<Set<string>> {
  const rows = await getDb()
    .select({ target: schema.designFrameElementEdits.target })
    .from(schema.designFrameElementEdits)
    .where(
      and(
        eq(schema.designFrameElementEdits.designId, designId),
        eq(schema.designFrameElementEdits.frameId, frameId),
        eq(schema.designFrameElementEdits.editedBy, "user"),
        gt(schema.designFrameElementEdits.editedAt, since),
      ),
    );
  // Style-rule targets are not reverted, only elements.
  return new Set(rows.map((r) => r.target).filter((t) => !t.includes("|")));
}

/**
 * An agent write must not overwrite what the user changed since the agent's
 * turn began: those elements keep their current markup and are reported back.
 */
export function restoreUserEdits(
  before: string,
  after: string,
  touched: ReadonlySet<string>,
): { content: string; skipped: SkippedAgentTarget[] } {
  if (touched.size === 0) return { content: after, skipped: [] };
  const targets = changedFrameTargets(before, after).filter((t) =>
    touched.has(t),
  );
  if (targets.length === 0) return { content: after, skipped: [] };
  const beforeSpans = elementSpans(before);
  const afterSpans = elementSpans(after);
  const both = targets.flatMap((id) => {
    const was = beforeSpans.get(id);
    const now = afterSpans.get(id);
    if (was && !now) {
      throw new Error(
        "An element you removed was changed by the user after your turn began. Re-read the design and leave it in place.",
      );
    }
    return was && now ? [{ id, was, now }] : [];
  });
  // A touched element inside another touched one is restored with its parent.
  const keep = both
    .filter(
      ({ id, now: [start, end] }) =>
        !both.some((o) => o.id !== id && o.now[0] <= start && end <= o.now[1]),
    )
    .sort((x, y) => y.now[0] - x.now[0]);
  let content = after;
  const skipped: SkippedAgentTarget[] = [];
  for (const { id, was, now } of keep) {
    content =
      content.slice(0, now[0]) +
      before.slice(was[0], was[1]) +
      content.slice(now[1]);
    skipped.push({ target: id, userValue: before.slice(was[0], was[2]) });
  }
  return { content, skipped };
}
