import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import listSuggestions from "@agent-native/core/review/suggestions/actions/list-resource-suggestions";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import {
  deleteDocumentComments,
  findDocumentComment,
  prepareDocumentComments,
  readDocumentCommentRows,
} from "../server/lib/document-comment-store.js";
import { CONTENT_DOCUMENT_SUGGESTION_ADAPTER } from "../server/lib/suggested-edits.js";
import { CONTENT_BLOCKS_FIELD_SUGGESTION_ADAPTER } from "../shared/blocks-field-suggestions.js";
import { ACTIVE_COMMENT_AI_STATUSES } from "../shared/comment-ai.js";
import { assertAgentsMayCommentOnPage } from "./_document-agent-lock.js";

const ACTIVE_AI_STATUSES = new Set<string>(ACTIVE_COMMENT_AI_STATUSES);

/**
 * Whether an Ask AI suggestion made in this thread still waits for review.
 * Reviewing it needs the thread and its request, which a thread delete removes.
 */
async function hasPendingAiSuggestion(
  documentId: string,
  threadId: string,
  ctx: Parameters<typeof listSuggestions.run>[1],
) {
  const { suggestions } = await listSuggestions.run(
    { resourceType: "document", resourceId: documentId, statuses: ["pending"] },
    ctx,
  );
  // Only one bound to an Ask AI request counts, as in the sidebar: creating
  // it checks the request's thread, while anyone can write sourceThreadId.
  return suggestions.some(
    (suggestion) =>
      (suggestion.adapterKind === CONTENT_DOCUMENT_SUGGESTION_ADAPTER ||
        suggestion.adapterKind === CONTENT_BLOCKS_FIELD_SUGGESTION_ADAPTER) &&
      suggestion.metadata?.sourceThreadId === threadId &&
      typeof suggestion.metadata.commentAiRequestId === "string",
  );
}

const refusePendingAiSuggestion = (): never =>
  fail(
    "Accept or reject the AI's suggestion in this thread before deleting it",
    { statusCode: 409, errorCode: "comment_ai_suggestion_pending" },
  );

const refuseActiveAi = (): never =>
  fail("Stop the AI working on this thread before deleting it", {
    statusCode: 409,
    errorCode: "comment_ai_already_active",
  });

const refuseBusyThread = (): never =>
  fail("This thread is being changed right now; try deleting it again", {
    statusCode: 409,
    errorCode: "comment_thread_busy",
  });

/** Whether a NOWAIT lock failed because another transaction holds the row. */
function isLockNotAvailable(error: unknown) {
  let current = error;
  // Drizzle wraps the driver's error in `cause`.
  for (let depth = 0; depth < 5; depth += 1) {
    if (!current || typeof current !== "object") return false;
    if ((current as { code?: unknown }).code === "55P03") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/** For a NOWAIT lock: refuses when the row is held, and rethrows the rest. */
const refuseWhenLocked =
  (refuse: () => never) =>
  (error: unknown): never => {
    if (isLockNotAvailable(error)) refuse();
    throw error;
  };

export default defineAction({
  description:
    "Delete a document comment. Deleting a thread's first comment deletes the whole thread with its replies. Authors can delete their own replies, and a thread no one else has commented in; otherwise editor access is required. A comment synced with Notion is refused, because Notion sync would bring it back; delete it in Notion. A thread can't be deleted while the AI works on it or while its AI suggestion waits for review.",
  schema: z.object({
    id: z.string().describe("Comment ID"),
    documentId: z.string().optional().describe("Document ID"),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args, ctx) => {
    const db = getDb();
    const comment = await findDocumentComment(db, args.id);
    if (
      !comment ||
      (args.documentId && comment.documentId !== args.documentId)
    ) {
      throw new Error(`Comment not found: ${args.id}`);
    }

    const { documentId, threadId } = comment;
    // A thread's first comment takes its replies with it.
    const deletesThread = !comment.parentId;
    const targeted = deletesThread
      ? { documentId, threadId }
      : { documentId, ids: [args.id] };
    // Compared without case, as update-comment and the sidebar compare them.
    const userEmail = getRequestUserEmail()?.trim().toLowerCase();
    const allTheirs = (targets: { authorEmail: string }[]) =>
      !!userEmail &&
      targets.every(
        ({ authorEmail }) => authorEmail.trim().toLowerCase() === userEmail,
      );

    const authorOnly = allTheirs(await readDocumentCommentRows(db, targeted));
    const access = await assertAccess(
      "document",
      documentId,
      authorOnly ? "commenter" : "editor",
    );
    assertAgentsMayCommentOnPage(access.resource, ctx);
    if (
      deletesThread &&
      (await hasPendingAiSuggestion(documentId, threadId, ctx))
    ) {
      refusePendingAiSuggestion();
    }

    await prepareDocumentComments(documentId);
    const deletedIds = await db.transaction(async (tx) => {
      if (deletesThread) {
        // Locked as add-comment locks it for a reply, so no reply lands in
        // the thread while it goes. This is the one lock a thread delete
        // waits for, and it holds nothing else yet.
        await readDocumentCommentRows(
          tx,
          { documentId, ids: [args.id] },
          "wait",
        );
      }
      // The rest of a thread is locked without waiting. Writers lock a
      // thread's comments in different orders (some in one statement that
      // can reach a reply before the root), so waiting on a reply while
      // holding the root could deadlock. A comment another transaction
      // holds is being changed right now, and the delete can be tried again.
      const targets = deletesThread
        ? await readDocumentCommentRows(tx, targeted, "nowait").catch(
            refuseWhenLocked(refuseBusyThread),
          )
        : await readDocumentCommentRows(tx, targeted, "wait");
      if (authorOnly && !allTheirs(targets)) {
        fail(
          "Someone else replied to this thread, so only an editor can delete it",
          {
            statusCode: 409,
            errorCode: "comment_thread_changed",
          },
        );
      }
      // Notion sync brings a synced comment back when it's missing here.
      if (targets.some(({ notionCommentId }) => notionCommentId)) {
        fail("This comment is synced with Notion; delete it in Notion", {
          statusCode: 409,
          errorCode: "comment_synced_with_notion",
        });
      }
      let requestIds: string[] = [];
      if (deletesThread) {
        // Each Ask AI request keeps a copy of the thread. Locked without
        // waiting too: one another transaction holds is the AI at work on it
        // (resuming it, saving its suggestion), and saving a suggestion locks
        // the thread's comments next. A resume that comes after waits for
        // this delete and then finds its request gone.
        const requests = await tx
          .select({
            id: schema.commentAiRequests.id,
            status: schema.commentAiRequests.status,
          })
          .from(schema.commentAiRequests)
          .where(
            and(
              eq(schema.commentAiRequests.documentId, documentId),
              eq(schema.commentAiRequests.threadId, threadId),
            ),
          )
          .for("update", { noWait: true })
          .catch(refuseWhenLocked(refuseActiveAi));
        if (requests.some(({ status }) => ACTIVE_AI_STATUSES.has(status))) {
          refuseActiveAi();
        }
        // Again under the lock, which saving a suggestion also takes, in case
        // a request finished with one since the check above.
        if (await hasPendingAiSuggestion(documentId, threadId, ctx)) {
          refusePendingAiSuggestion();
        }
        requestIds = requests.map(({ id }) => id);
      }
      const ids = targets.map(({ id }) => id);
      if (!ids.length) return ids;
      await deleteDocumentComments(tx, documentId, ids, userEmail);
      if (requestIds.length) {
        await tx
          .delete(schema.commentAiAttempts)
          .where(inArray(schema.commentAiAttempts.requestId, requestIds));
        await tx
          .delete(schema.commentAiRequests)
          .where(inArray(schema.commentAiRequests.id, requestIds));
      }
      return ids;
    });

    await writeAppState("refresh-signal", { ts: Date.now() });
    return { ok: true, documentId, deletedIds };
  },
  changeResource: (input, result) =>
    documentChangeResource(input.documentId ?? result.documentId),
});
