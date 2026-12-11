import {
  deferMigration,
  getDbExec,
  type MigrationRunResult,
} from "@agent-native/core/db";
import { mutateSetting } from "@agent-native/core/settings";

import { prepareDocumentComments } from "./document-comment-store.js";

export const DOCUMENT_COMMENT_COPY_STATE_KEY =
  "content-document-comment-copy-v2";

const LONGEST_LEASE_MS = 90_000;

const LEASE_MARGIN_MS = 15_000;

const UNCOPIED_PAGES_SQL = `SELECT DISTINCT c.document_id
    FROM document_comments c
    JOIN documents d ON d.id = c.document_id
   WHERE NOT EXISTS (
     SELECT 1 FROM agent_review_comments k WHERE k.id = c.id)
   ORDER BY c.document_id`;

function leaseEnd(state: Record<string, unknown> | null): number {
  const run: unknown = state?.run;
  if (
    !run ||
    typeof run !== "object" ||
    !("leaseUntil" in run) ||
    typeof run.leaseUntil !== "string"
  )
    return 0;
  return Date.parse(run.leaseUntil) || 0;
}

async function copyCommentsTheReviewKitLacks(): Promise<string[]> {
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

export async function stopDocumentCommentCopy(
  leaseMarginMs = LEASE_MARGIN_MS,
): Promise<MigrationRunResult> {
  let leaseUntil = 0;
  await mutateSetting(DOCUMENT_COMMENT_COPY_STATE_KEY, (current) => {
    leaseUntil = leaseEnd(current);
    return { ...current, stage: "done", run: null };
  });
  const wait =
    Math.min(leaseUntil, Date.now() + LONGEST_LEASE_MS) +
    leaseMarginMs -
    Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  const failed = await copyCommentsTheReviewKitLacks();
  return failed.length ? deferMigration() : undefined;
}
