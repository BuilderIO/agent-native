import { defineAction, fail } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import {
  getRequestUserEmail,
  getRequestUserName,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import {
  attachableCommentImages,
  commentWriteByAgent,
} from "../server/lib/comment-images.js";
import {
  assertMentionsInText,
  submittedCommentMentions,
} from "../server/lib/comment-mention-input.js";
import { notifyEditedCommentMentions } from "../server/lib/comment-notifications.js";
import { commentSubmissionSource } from "../server/lib/comment-submission-source.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import {
  findDocumentComment,
  prepareDocumentComments,
  readDocumentCommentRows,
  saveDocumentComments,
} from "../server/lib/document-comment-store.js";
import { firstRow } from "../server/lib/first-row.js";
import {
  MAX_COMMENT_IMAGES,
  MAX_SUBMITTED_COMMENT_IMAGES,
  readStoredCommentImages,
  serializeStoredCommentImages,
} from "../shared/comment-images.js";
import {
  personMentions,
  readStoredCommentMentions,
  serializeStoredCommentMentions,
} from "../shared/comment-mentions.js";
import {
  contentChangeActor,
  enqueueCommentWebhooks,
  scheduleContentWebhookDelivery,
} from "./_content-webhooks.js";
import { assertAgentsMayCommentOnPage } from "./_document-agent-lock.js";

export default defineAction({
  description:
    "Update one exact document comment by ID. Provide content, mentions, attachments, resolved, or a combination; calls without a mutation fail. Comment text supports inline Markdown without headings. Resolving or reopening applies to the full thread; include documentId to fail closed on a mismatched pair.",
  mcpTool: true,
  schema: z.object({
    id: z.string().describe("Comment ID"),
    documentId: z.string().optional().describe("Document ID"),
    content: z.string().min(1).optional().describe("New comment text"),
    mentions: z
      .union([z.string(), z.array(z.unknown())])
      .optional()
      .describe(
        'JSON-encoded mentions, one per @name in the final text in text order; omitted, the stored mentions must still match it. People: {"email","name"}; agents: {"kind":"agent","model","name"}. A malformed list, or an entry no @name in the final text reaches, is rejected with a 400. People the edit newly mentions are emailed.',
      ),
    attachments: z
      .array(z.unknown())
      .max(MAX_SUBMITTED_COMMENT_IMAGES)
      .optional()
      .describe(
        `The comment's images after the edit, up to ${MAX_COMMENT_IMAGES}, each { url, name, contentType }: the ones list-comments shows it keeping, plus any the caller uploaded to this page through the comment box, which an agent can't do. An empty list removes them all.`,
      ),
    resolved: z.coerce.boolean().optional().describe("Resolved state"),
  }),
  run: async (args, ctx) => {
    if (
      args.content === undefined &&
      args.mentions === undefined &&
      args.attachments === undefined &&
      args.resolved === undefined
    ) {
      fail(
        "Provide content, mentions, attachments, or resolved to update a comment",
        { statusCode: 400, errorCode: "comment_update_empty" },
      );
    }

    const db = getDb();
    const comment = await findDocumentComment(db, args.id);
    if (
      !comment ||
      (args.documentId && comment.documentId !== args.documentId)
    ) {
      throw new Error(`Comment not found: ${args.id}`);
    }

    const userEmail = getRequestUserEmail();
    const isAuthor =
      typeof userEmail === "string" &&
      comment.authorEmail.trim().toLowerCase() ===
        userEmail.trim().toLowerCase();
    const access = await assertAccess(
      "document",
      comment.documentId,
      args.resolved === true || args.resolved === false || !isAuthor
        ? "editor"
        : "commenter",
    );
    // guard:allow-bare-error — invariant: assertAccess refuses a signed-out caller
    if (!userEmail) throw new Error("no authenticated user");
    assertAgentsMayCommentOnPage(access.resource, ctx);

    const updatedAt = new Date().toISOString();
    const mentions =
      args.mentions === undefined
        ? undefined
        : submittedCommentMentions(args.mentions);
    const storedMentions = readStoredCommentMentions(comment.mentionsJson);
    if (args.content !== undefined || mentions !== undefined) {
      assertMentionsInText(
        args.content ?? comment.content,
        mentions ?? storedMentions,
      );
    }
    const alreadyMentioned = new Set(
      personMentions(storedMentions).map((mention) =>
        mention.email.trim().toLowerCase(),
      ),
    );
    const addedMentions = personMentions(mentions ?? []).filter(
      (mention) => !alreadyMentioned.has(mention.email.trim().toLowerCase()),
    );
    const images =
      args.attachments === undefined
        ? undefined
        : await attachableCommentImages({
            documentId: comment.documentId,
            userEmail,
            images: args.attachments,
            kept: readStoredCommentImages(comment.attachmentsJson),
            byAgent: commentWriteByAgent(ctx),
          });
    const contentUpdates = {
      updatedAt,
      ...(args.content !== undefined ? { content: args.content } : {}),
      ...(mentions !== undefined
        ? { mentionsJson: serializeStoredCommentMentions(mentions) }
        : {}),
      ...(images !== undefined
        ? { attachmentsJson: serializeStoredCommentImages(images) }
        : {}),
    };
    const { documentId, threadId } = comment;

    let webhookEvents = 0;
    await prepareDocumentComments(comment.documentId);
    if (args.resolved !== undefined) {
      await db.transaction(async (tx) => {
        const root = firstRow(
          await readDocumentCommentRows(
            tx,
            { documentId, ids: [threadId] },
            "wait",
          ),
        );
        const thread = await readDocumentCommentRows(
          tx,
          { documentId, threadId },
          "wait",
        );
        if (args.resolved && root && !root.resolved) {
          webhookEvents = await enqueueCommentWebhooks(
            tx as unknown as ReturnType<typeof getDb>,
            {
              type: "comment.resolved",
              comment: {
                id: root.id,
                documentId: comment.documentId,
                threadId: comment.threadId,
                parentId: null,
                authorEmail: root.authorEmail,
                // The thread's first comment may have been edited just above.
                content:
                  args.id === root.id && args.content !== undefined
                    ? args.content
                    : root.content,
                resolved: true,
              },
              actor: contentChangeActor(ctx),
            },
          );
        }
        await saveDocumentComments(
          tx,
          documentId,
          thread.map((saved) => ({
            ...saved,
            ...(saved.id === args.id ? contentUpdates : {}),
            resolved: args.resolved ? 1 : 0,
            updatedAt,
          })),
        );
      });
      if (webhookEvents) scheduleContentWebhookDelivery();
    } else {
      await db.transaction(async (tx) => {
        const edited = await readDocumentCommentRows(
          tx,
          { documentId, ids: [args.id] },
          "wait",
        );
        await saveDocumentComments(
          tx,
          documentId,
          edited.map((saved) => ({ ...saved, ...contentUpdates })),
        );
      });
    }

    await writeAppState("refresh-signal", { ts: Date.now() });
    // The email names whoever made the edit: an editor can add a mention to
    // someone else's comment.
    const notified = addedMentions.length
      ? await notifyEditedCommentMentions({
          documentId: comment.documentId,
          documentTitle: (access.resource.title as string | null) ?? "",
          orgId: (access.resource.orgId as string | null) ?? null,
          threadId: comment.threadId,
          ownerEmail: access.resource.ownerEmail as string,
          authorEmail: userEmail,
          authorName: getRequestUserName(),
          submissionSource: commentSubmissionSource(ctx?.caller),
          content: args.content ?? comment.content,
          mentions: addedMentions,
          imageCount: (
            images ?? readStoredCommentImages(comment.attachmentsJson)
          ).length,
          isReply: comment.threadId !== args.id,
        })
      : undefined;
    return {
      ok: true,
      ...(args.resolved !== undefined ? { resolved: args.resolved } : {}),
      documentId: comment.documentId,
      ...(notified ? { notified } : {}),
    };
  },
  changeResource: (input, result) =>
    documentChangeResource(input.documentId ?? result.documentId),
});
