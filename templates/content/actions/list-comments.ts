import { defineAction } from "@agent-native/core/action";
import { listReviewCommentReactors } from "@agent-native/core/review";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { resolveUserProfileName } from "@agent-native/core/user-profile";
import { getUserProfiles } from "@agent-native/core/user-profile/server";
import { z } from "zod";

import { readDocumentComments } from "../server/lib/document-comments.js";
import {
  commentImageAgentLinks,
  readsWithoutSessionCookie,
} from "../server/lib/private-media-agent-links.js";
import { commentImageMediaId } from "../shared/comment-images.js";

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
    const rows = await readDocumentComments(
      documentId,
      access.resource.ownerEmail as string,
    );
    const profiles = await getUserProfiles(rows.map((row) => row.authorEmail));
    const reactors = await listReviewCommentReactors(rows.map(({ id }) => id));
    const viewer = getRequestUserEmail()?.toLowerCase();
    const reactions = (commentId: string) =>
      Object.entries(reactors[commentId] ?? {}).map(([reaction, emails]) => ({
        reaction,
        count: emails.length,
        reactedByMe:
          viewer !== undefined &&
          emails.some((email) => email.toLowerCase() === viewer),
      }));

    const mapped = rows.map((row) => ({
      id: row.id,
      document_id: row.documentId,
      thread_id: row.threadId,
      parent_id: row.parentId,
      content: row.content,
      quoted_text: row.quotedText,
      anchor_prefix: row.anchorPrefix,
      anchor_suffix: row.anchorSuffix,
      anchor_start_offset: row.anchorStartOffset,
      property_id: row.propertyId,
      property_name: row.propertyName,
      property_value: row.propertyValue,
      field_id: row.fieldId,
      field_name: row.fieldName,
      block_id: row.blockId,
      block_type: row.blockType,
      mentions: row.mentions,
      attachments: row.attachments,
      author_email: row.authorEmail,
      submission_source: row.submissionSource,
      submission_run_id: row.submissionRunId,
      submission_thread_id: row.submissionThreadId,
      actor_kind: row.actorKind,
      author_model: row.authorModel,
      author_effort: row.authorEffort,
      author_client: row.authorClient,
      author_name: resolveUserProfileName(
        row.authorEmail,
        row.authorName,
        profiles.get(row.authorEmail.toLowerCase())?.name,
      ),
      resolved: row.resolved ? 1 : 0,
      created_at: row.createdAt,
      updated_at: row.updatedAt,
      notion_comment_id: row.notionCommentId,
      reactions: reactions(row.id),
    }));

    const privateMediaLinks = readsWithoutSessionCookie(ctx)
      ? await commentImageAgentLinks({
          documentId,
          mediaIds: rows.flatMap((row) =>
            row.attachments.flatMap(
              (image) => commentImageMediaId(image) ?? [],
            ),
          ),
        })
      : undefined;

    return {
      comments: mapped,
      ...(privateMediaLinks ? { privateMediaLinks } : {}),
    };
  },
});
