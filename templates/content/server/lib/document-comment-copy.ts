import {
  deferMigration,
  getDbExec,
  type MigrationRunResult,
} from "@agent-native/core/db";
import { getSetting, mutateSetting } from "@agent-native/core/settings";

import { prepareDocumentCommentMirror } from "./document-comment-mirror.js";
import { prepareDocumentComments } from "./document-comment-store.js";

export const DOCUMENT_COMMENT_COPY_STATE_KEY =
  "content-document-comment-copy-v2";

const LONGEST_LEASE_MS = 90_000;

const ABANDONED_AFTER_MS = 60_000;

const POLL_MS = 1_000;

const LONGEST_WAIT_MS = 5 * 60_000;

const UNCOPIED_PAGES_SQL = `SELECT DISTINCT c.document_id
    FROM document_comments c
    JOIN documents d ON d.id = c.document_id
   WHERE NOT EXISTS (
     SELECT 1 FROM agent_review_comments k WHERE k.id = c.id)
   ORDER BY c.document_id`;

function runningUntil(
  state: Record<string, unknown> | null,
  graceMs: number,
): number {
  const run: unknown = state?.run;
  if (!run || typeof run !== "object") return 0;
  const leaseUntil =
    "leaseUntil" in run && typeof run.leaseUntil === "string"
      ? Date.parse(run.leaseUntil) || 0
      : 0;
  return Math.min(leaseUntil, Date.now() + LONGEST_LEASE_MS) + graceMs;
}

async function copyCommentsTheReviewKitLacks(): Promise<string[]> {
  await prepareDocumentCommentMirror();
  // guard:allow-unscoped — the copy covers every Page with comments, and reads only their IDs.
  const { rows } = await getDbExec().execute(UNCOPIED_PAGES_SQL);
  const failed: string[] = [];
  for (const row of rows) {
    const documentId = String(row.document_id);
    try {
      await prepareDocumentComments(documentId);
    } catch (error) {
      failed.push(documentId);
      console.warn(
        `[db] Couldn't copy the comments on page ${documentId} to the review kit:`,
        error instanceof Error ? error.message : error,
      );
    }
  }
  console.info(
    `[db] Copied the comments on ${rows.length - failed.length} of ${rows.length} page(s) the review kit lacked`,
  );
  return failed;
}

export interface StopDocumentCommentCopyOptions {
  graceMs?: number;
  pollMs?: number;
  longestWaitMs?: number;
}

export async function stopDocumentCommentCopy({
  graceMs = ABANDONED_AFTER_MS,
  pollMs = POLL_MS,
  longestWaitMs = LONGEST_WAIT_MS,
}: StopDocumentCommentCopyOptions = {}): Promise<MigrationRunResult> {
  const giveUpAt = Date.now() + longestWaitMs;
  for (;;) {
    const until = runningUntil(
      await getSetting(DOCUMENT_COMMENT_COPY_STATE_KEY, { bypassCache: true }),
      graceMs,
    );
    if (until <= Date.now()) {
      let found: Record<string, unknown> | null = null;
      const saved = await mutateSetting(
        DOCUMENT_COMMENT_COPY_STATE_KEY,
        (current) => {
          found = current;
          return runningUntil(current, graceMs) > Date.now()
            ? (current ?? {})
            : { ...current, stage: "done", run: null };
        },
      );
      if (saved.stage === "done" && saved.run === null) {
        console.info(
          `[db] Stopped the background copy of Content's comments at ${JSON.stringify(found)}`,
        );
        break;
      }
      continue;
    }
    if (Date.now() >= giveUpAt)
      throw new Error(
        "The background copy of Content's comments is still running; release again once it stops.",
      );
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(pollMs, until - Date.now())),
    );
  }
  const failed = await copyCommentsTheReviewKitLacks();
  return failed.length ? deferMigration() : undefined;
}
