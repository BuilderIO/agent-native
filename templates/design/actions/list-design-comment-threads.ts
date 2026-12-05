import { defineAction } from "@agent-native/core/action";
import {
  queryReviewComments,
  redactPublicReviewCommentIdentity,
  shouldRedactReviewIdentity,
  type ReviewResourceContext,
} from "@agent-native/core/review";
import { assertAccess } from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { resolveReviewNodes } from "../server/lib/review-node-status.js";
import {
  reviewNodeReference,
  type ReviewNodeReference,
} from "../shared/review-node-reference.js";

const DEFAULT_LIMIT = 100;
const COMMENT_SCAN_LIMIT = 500;

export default defineAction({
  description:
    "List a design's comment threads with the canvas object each one is attached to. Every thread carries targetNodeId (the design node id, the same id edit-design and view-screen use), nodeName, nodeType, screenId, lastKnownPoint and nodeStatus: present, missing (the node was deleted; the thread stays and keeps its last known position) or unknown (the screen's source cannot be read). Pass nodeId to get only the threads on one object, screenId for one screen. Act on a thread's object by passing its targetNodeId to the edit actions.",
  schema: z.object({
    designId: z.string().min(1),
    nodeId: z
      .string()
      .min(1)
      .optional()
      .describe("Only threads attached to this node id."),
    screenId: z
      .string()
      .min(1)
      .optional()
      .describe("Only threads on this screen (design file id)."),
    includeResolved: z.boolean().optional(),
    limit: z.number().int().positive().max(500).optional(),
  }),
  outputSchema: z.object({
    threads: z.array(
      z.object({
        threadId: z.string(),
        rootCommentId: z.string(),
        status: z.string(),
        body: z.string(),
        author: z.string(),
        replyCount: z.number(),
        targetNodeId: z.string().nullable(),
        nodeName: z.string().nullable(),
        nodeType: z.string().nullable(),
        screenId: z.string().nullable(),
        lastKnownPoint: z
          .object({ xPct: z.number(), yPct: z.number() })
          .nullable(),
        nodeStatus: z.enum(["present", "missing", "unknown"]),
      }),
    ),
    truncated: z.boolean(),
  }),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: "search",
  parallelSafe: true,
  run: async (args, ctx) => {
    const access = await assertAccess("design", args.designId, "viewer");
    const reviewContext = ctx as ReviewResourceContext | undefined;
    const redact = shouldRedactReviewIdentity(reviewContext, {
      role: access.role,
      visibility: access.resource.visibility,
    });
    const limit = args.limit ?? DEFAULT_LIMIT;
    const comments = await queryReviewComments({
      resourceType: "design",
      resourceId: args.designId,
      scope: {
        userEmail: reviewContext?.userEmail ?? null,
        orgId: reviewContext?.orgId ?? null,
      },
      bypassScope: true,
      includeResolved: args.includeResolved ?? false,
      includeDeleted: false,
      ...(args.screenId ? { targetId: args.screenId } : {}),
      limit: COMMENT_SCAN_LIMIT,
    });
    const roots = comments.filter((comment) => !comment.parentCommentId);
    const replyCount = new Map<string, number>();
    for (const comment of comments) {
      if (comment.parentCommentId) {
        replyCount.set(
          comment.threadId,
          (replyCount.get(comment.threadId) ?? 0) + 1,
        );
      }
    }
    const candidates = roots.filter((root) => {
      if (!args.nodeId) return true;
      return reviewNodeReference(root).targetNodeId === args.nodeId;
    });
    const page = candidates.slice(0, limit);
    const designs = await getDb()
      .select({ id: schema.designs.id, data: schema.designs.data })
      .from(schema.designs)
      .where(eq(schema.designs.id, args.designId))
      .limit(1);
    const design = designs.length > 0 ? designs[0] : undefined;
    const nodes = design
      ? await resolveReviewNodes(
          design,
          page.map((root) => ({
            key: root.threadId,
            screenId: root.targetId,
            anchor: root.anchor,
          })),
        )
      : new Map();
    const threads: ThreadListing[] = page.map((root) => {
      const shown = redact ? redactPublicReviewCommentIdentity(root) : root;
      const resolved = nodes.get(root.threadId);
      return {
        threadId: root.threadId,
        rootCommentId: root.id,
        status: root.status,
        body: shown.body.slice(0, 500),
        author: shown.authorName ?? shown.authorEmail ?? shown.createdBy,
        replyCount: replyCount.get(root.threadId) ?? 0,
        ...reviewNodeReference(
          root,
          resolved?.status ?? "unknown",
          resolved ?? undefined,
        ),
      };
    });
    return {
      threads,
      truncated:
        candidates.length > page.length ||
        comments.length >= COMMENT_SCAN_LIMIT,
    };
  },
});

type ThreadListing = ReviewNodeReference & {
  threadId: string;
  rootCommentId: string;
  status: string;
  body: string;
  author: string;
  replyCount: number;
};
