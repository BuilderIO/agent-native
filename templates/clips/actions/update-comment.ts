import { defineAction, fail } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { ReviewCommentRevisionConflictError } from "@agent-native/core/review";
import updateReviewComment from "@agent-native/core/review/actions/update-review-comment";
import { ForbiddenError } from "@agent-native/core/sharing";
import { z } from "zod";

import { assertCommentAccess } from "../server/lib/comment-access.js";
import { resolveCommentMentions } from "../server/lib/comment-mentions.js";
import { commentAttachmentsSchema } from "../server/lib/recording-comment-attachments.js";
import {
  clipsMentions,
  findRecordingComment,
  kitMentions,
  RECORDING_REVIEW_RESOURCE,
  recordingCommentImages,
  recordingReviewContext,
} from "../server/lib/recording-comments.js";
import { sameOwnerEmail } from "../server/lib/recordings.js";
import {
  displayCommentMentions,
  mentionsForCommentText,
} from "../shared/comment-mentions.js";

const mentionSchema = z.object({
  email: z.string().email(),
  name: z.string().trim().min(1),
});

export default defineAction({
  description:
    "Edit your comment's text or images. Keep at least one image or some text.",
  schema: z
    .object({
      id: z.string().describe("Comment ID"),
      content: z
        .string()
        .trim()
        .optional()
        .describe(
          "Inline Markdown without headings. Omit to keep the current text.",
        ),
      attachments: commentAttachmentsSchema
        .optional()
        .describe(
          "Replacement images. Omit to keep the current images or send [] to remove them.",
        ),
      mentions: z
        .union([z.string(), z.array(mentionSchema).max(20)])
        .optional()
        .describe("Organization members mentioned in the updated comment"),
    })
    .refine(
      (args) => args.content !== undefined || args.attachments !== undefined,
      {
        message: "Provide text or images to update.",
      },
    ),
  mcpTool: "search",
  run: async (args, ctx) => {
    const reviewCtx = recordingReviewContext(ctx);
    const userEmail = reviewCtx.userEmail;
    if (!userEmail) {
      throw new Error("Sign in required to edit comments.");
    }

    const existing = await findRecordingComment(args.id);
    if (!existing) throw new Error(`Comment not found: ${args.id}`);

    const access = await assertCommentAccess(
      existing.resourceId,
      "write",
      ctx?.requestHeaders,
    );

    if (!sameOwnerEmail(existing.authorEmail, userEmail)) {
      throw new ForbiddenError(
        "Only the comment author can edit this comment.",
      );
    }

    const recording = access.resource as { organizationId: string | null };
    const mentions =
      args.content === undefined
        ? undefined
        : await resolveCommentMentions(
            args.mentions === undefined
              ? mentionsForCommentText(
                  args.content,
                  clipsMentions(existing.mentions),
                )
              : args.mentions,
            recording.organizationId ?? "",
          );

    const updated = await Promise.resolve(
      updateReviewComment.run(
        {
          resourceType: RECORDING_REVIEW_RESOURCE,
          resourceId: existing.resourceId,
          commentId: existing.id,
          body: args.content,
          mentions: mentions && kitMentions(mentions),
          attachments: args.attachments,
          ...(existing.revision ? { expectedRevision: existing.revision } : {}),
        },
        reviewCtx,
      ),
    ).catch((error: unknown) => {
      if (error instanceof ReviewCommentRevisionConflictError) {
        fail(
          `Comment ${args.id} changed before this edit could be saved. Refresh and try again.`,
          { errorCode: "comment_changed", statusCode: 409 },
        );
      }
      throw error;
    });

    await writeAppState("refresh-signal", { ts: Date.now() });

    return {
      id: args.id,
      content: updated.body,
      attachments: await recordingCommentImages(updated, {
        role: access.role,
        visibility: access.resource.visibility,
        userEmail,
      }),
      mentions: displayCommentMentions(clipsMentions(updated.mentions)),
      updatedAt: updated.updatedAt,
    };
  },
});
