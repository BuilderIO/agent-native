import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import { ForbiddenError } from "../../sharing/access.js";
import { roleSatisfies } from "../../sharing/schema.js";
import {
  assertReviewCommentHasContent,
  MAX_REVIEW_IMAGE_ATTACHMENTS,
  sanitizeReviewCommentAttachmentEdit,
  sanitizeReviewCommentMetadata,
} from "../attachments.js";
import { extractReviewMentions, normalizeReviewMentions } from "../mentions.js";
import {
  assertPersonReviewAnchorKind,
  canCommentOnReviewableResource,
  resolveReviewableResourceAccess,
  reviewCommentPolicy,
  reviewWriteRefusal,
} from "../registry.js";
import { getReviewCommentById, updateReviewComment } from "../store.js";
import type { ReviewResourceContext } from "../types.js";

const mentionSchema = z.object({
  label: z.string().min(1),
  email: z.string().email().nullable().optional(),
  id: z.string().nullable().optional(),
});

const attachmentSchema = z.object({
  url: z.string().min(1),
  name: z.string().optional(),
  contentType: z.string().optional(),
  provider: z.string().optional(),
});

const schema = z
  .object({
    resourceType: z.string().min(1),
    resourceId: z.string().min(1),
    commentId: z.string().min(1),
    body: z
      .string()
      .optional()
      .describe("Inline Markdown; may be empty when the comment has an image"),
    // As many as a comment keeps, so a longer list is refused before any of
    // its URLs are checked, rather than cut short.
    attachments: z
      .array(attachmentSchema)
      .max(MAX_REVIEW_IMAGE_ATTACHMENTS)
      .optional()
      .describe(
        `The comment's images, in place of the ones it has; at most ${MAX_REVIEW_IMAGE_ATTACHMENTS}`,
      ),
    anchor: z.unknown().optional(),
    anchorKind: z.string().min(1).nullable().optional(),
    anchorVersion: z.number().int().positive().nullable().optional(),
    mentions: z.array(mentionSchema).optional(),
    expectedRevision: z
      .number()
      .int()
      .positive()
      .optional()
      .describe(
        "The comment's revision when read; a newer one refuses the edit with revision_conflict",
      ),
  })
  .refine(
    (args) =>
      args.body !== undefined ||
      args.attachments !== undefined ||
      args.anchor !== undefined,
    { message: "Provide a body, attachments or anchor to update" },
  );

export default defineAction({
  description:
    "Update an authored review comment's body or images, or its canvas anchor.",
  schema,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpTool: "search",
  run: async (args, ctx) => {
    const actionCtx = ctx as ReviewResourceContext | undefined;
    const scope = {
      userEmail: actionCtx?.userEmail ?? null,
      orgId: actionCtx?.orgId ?? null,
    };
    const access = await resolveReviewableResourceAccess(
      args.resourceType,
      args.resourceId,
      actionCtx,
    );
    const comment = await getReviewCommentById(args.commentId, scope, {
      bypassScope: Boolean(access),
    });
    if (
      !comment ||
      comment.resourceType !== args.resourceType ||
      comment.resourceId !== args.resourceId
    ) {
      fail("Review comment not found", {
        statusCode: 404,
        errorCode: "not_found",
      });
    }
    const isAuthor =
      Boolean(actionCtx?.userEmail) &&
      normalizeEmail(comment.authorEmail) ===
        normalizeEmail(actionCtx?.userEmail);
    const changesContent =
      args.body !== undefined ||
      args.mentions !== undefined ||
      args.attachments !== undefined;
    if (
      !access ||
      !canCommentOnReviewableResource(args.resourceType, access) ||
      (changesContent
        ? !isAuthor
        : !isAuthor && !roleSatisfies(access.role, "editor"))
    ) {
      throw new ForbiddenError(
        reviewWriteRefusal(
          args.resourceType,
          access,
          "Not allowed to update this review comment",
        ),
      );
    }
    if (args.anchor !== undefined) {
      // The kind the moved anchor ends up with, worked out as the store does.
      assertPersonReviewAnchorKind(
        args.anchorKind !== undefined
          ? args.anchorKind
          : args.anchor === null
            ? null
            : comment.anchorKind,
      );
    }
    const { invalidImages } = reviewCommentPolicy(args.resourceType);
    const attachments =
      args.attachments === undefined
        ? undefined
        : await sanitizeReviewCommentAttachmentEdit(
            args.attachments,
            comment.metadata,
            invalidImages,
          );
    // Checked here for a quick answer, and again by the store against the
    // locked row, so a change made meanwhile can't empty the comment.
    const body = args.body ?? comment.body;
    const needsVisibleImage =
      changesContent && invalidImages === "reject" && !body.trim();
    if (changesContent) {
      const metadata =
        attachments === undefined ? comment.metadata : { attachments };
      assertReviewCommentHasContent(
        body,
        needsVisibleImage
          ? await sanitizeReviewCommentMetadata(metadata)
          : metadata,
      );
    }
    const mentions =
      args.body === undefined
        ? undefined
        : normalizeReviewMentions([
            ...normalizeReviewMentions(args.mentions),
            ...extractReviewMentions(args.body),
          ]);
    const updated = await updateReviewComment(
      args.commentId,
      {
        ...(args.body !== undefined ? { body: args.body } : {}),
        ...(attachments !== undefined ? { attachments } : {}),
        ...(args.anchor !== undefined ? { anchor: args.anchor } : {}),
        ...(args.anchor !== undefined && args.anchorKind !== undefined
          ? { anchorKind: args.anchorKind }
          : {}),
        ...(args.anchor !== undefined && args.anchorVersion !== undefined
          ? { anchorVersion: args.anchorVersion }
          : {}),
        ...(mentions !== undefined ? { mentions } : {}),
      },
      { resourceType: args.resourceType, resourceId: args.resourceId },
      {
        // An image edit is worked out from the comment as read above, so
        // with no revision given it saves only over that one: an image
        // change made since is refused as a conflict rather than undone.
        expectedRevision:
          args.expectedRevision ??
          (attachments !== undefined || needsVisibleImage
            ? comment.revision
            : undefined),
        requireContent: changesContent,
        actorEmail: actionCtx?.userEmail ?? null,
      },
    );
    if (!updated) {
      fail("Review comment not found", {
        statusCode: 404,
        errorCode: "not_found",
      });
    }
    return updated;
  },
  audit: {
    target: (args) => ({
      type: args.resourceType,
      id: args.resourceId,
    }),
  },
});

function normalizeEmail(email: string | null | undefined): string | null {
  const normalized = email?.trim().toLowerCase();
  return normalized || null;
}
