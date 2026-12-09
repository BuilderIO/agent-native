import { defineAction } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { resolveUserProfileName } from "@agent-native/core/user-profile";
import { getUserProfiles } from "@agent-native/core/user-profile/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  commentImageAgentLinks,
  readsWithoutSessionCookie,
} from "../server/lib/private-media-agent-links.js";
import {
  commentImageMediaId,
  readStoredCommentImages,
} from "../shared/comment-images.js";
import { readStoredCommentMentions } from "../shared/comment-mentions.js";

export default defineAction({
  description:
    "List every access-scoped comment on one document in thread order, including anchors, authors, mentions, replies, resolution state, emoji reactions, and timestamps. A thread on a Property value has property_id, with the Property's name and value as they were when the thread started. A thread in a Blocks field tab other than the page body has field_id, with field_name as the field was called when the thread started; null field_id means the page body. A thread on a whole block, such as a video, has block_id and block_type and no quoted_text; a video's block_id is the id attribute of its tag in get-document's content, and an image's or audio clip's is its blockId in get-document's mediaBlocks (a thread started before the clip had one, or in a Blocks field tab, names an id derived from its file, which isn't in the content). A comment's images are in attachments as { url, name, contentType }, with url /api/private-media/<id>; privateMediaLinks gives each one a link that opens it without signing in for an hour.",
  deferLoading: false,
  mcpTool: true,
  schema: z.object({
    documentId: z.string().describe("Document ID"),
  }),
  http: { method: "GET" },
  run: async (args, ctx) => {
    const documentId = args.documentId;

    const access = await assertAccess("document", documentId, "viewer");
    const ownerEmail = access.resource.ownerEmail as string;
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.documentComments)
      .where(
        and(
          eq(schema.documentComments.documentId, documentId),
          eq(schema.documentComments.ownerEmail, ownerEmail),
        ),
      )
      .orderBy(asc(schema.documentComments.createdAt));
    const profiles = await getUserProfiles(rows.map((row) => row.authorEmail));
    const reactionRows = await db
      .select({
        commentId: schema.documentCommentReactions.commentId,
        actorEmail: schema.documentCommentReactions.actorEmail,
        reaction: schema.documentCommentReactions.reaction,
        createdAt: schema.documentCommentReactions.createdAt,
      })
      .from(schema.documentCommentReactions)
      .where(
        and(
          eq(schema.documentCommentReactions.documentId, documentId),
          eq(schema.documentCommentReactions.ownerEmail, ownerEmail),
        ),
      )
      .orderBy(asc(schema.documentCommentReactions.createdAt));
    const viewer = getRequestUserEmail()?.toLowerCase();
    // Group per comment in first-reacted order: [{ reaction, count, reactedByMe }].
    const reactions = new Map<
      string,
      Map<string, { reaction: string; count: number; reactedByMe: boolean }>
    >();
    for (const row of reactionRows) {
      const byReaction = reactions.get(row.commentId) ?? new Map();
      reactions.set(row.commentId, byReaction);
      const entry = byReaction.get(row.reaction) ?? {
        reaction: row.reaction,
        count: 0,
        reactedByMe: false,
      };
      entry.count += 1;
      if (viewer && row.actorEmail.toLowerCase() === viewer)
        entry.reactedByMe = true;
      byReaction.set(row.reaction, entry);
    }

    const images = new Map(
      rows.map((row) => [row.id, readStoredCommentImages(row.attachmentsJson)]),
    );
    const mapped = rows.map((row) => ({
      id: row.id,
      document_id: row.documentId,
      thread_id: row.threadId,
      parent_id: row.parentId,
      content: row.content,
      quoted_text: row.quotedText,
      anchor_prefix: row.anchorPrefix,
      anchor_suffix: row.anchorSuffix,
      anchor_start_offset:
        row.anchorStartOffset == null ? null : Number(row.anchorStartOffset),
      property_id: row.propertyId,
      property_name: row.propertyName,
      property_value: row.propertyValue,
      field_id: row.fieldId,
      field_name: row.fieldName,
      block_id: row.blockId,
      block_type: row.blockType,
      mentions: readStoredCommentMentions(row.mentionsJson),
      attachments: images.get(row.id) ?? [],
      author_email: row.authorEmail,
      submission_source: row.submissionSource,
      submission_run_id: row.submissionRunId,
      submission_thread_id: row.submissionThreadId,
      actor_kind:
        row.actorKind ??
        (row.submissionSource === "agent" || row.submissionSource === "mcp"
          ? "agent"
          : "human"),
      author_model: row.authorModel,
      author_effort: row.authorEffort,
      author_client: row.authorClient,
      author_name: resolveUserProfileName(
        row.authorEmail,
        row.authorName,
        profiles.get(row.authorEmail.toLowerCase())?.name,
      ),
      resolved: row.resolved,
      created_at: row.createdAt,
      updated_at: row.updatedAt,
      notion_comment_id: row.notionCommentId,
      reactions: [...(reactions.get(row.id)?.values() ?? [])],
    }));

    const privateMediaLinks = readsWithoutSessionCookie(ctx)
      ? await commentImageAgentLinks({
          documentId,
          mediaIds: [...images.values()].flatMap((list) =>
            list.flatMap((image) => commentImageMediaId(image) ?? []),
          ),
        })
      : undefined;

    return {
      comments: mapped,
      ...(privateMediaLinks ? { privateMediaLinks } : {}),
    };
  },
});
