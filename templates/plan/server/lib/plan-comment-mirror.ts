import {
  deleteMirroredReviewComments,
  type ReviewCommentCopy,
  type ReviewMirrorResource,
} from "@agent-native/core/review";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { planCommentRouting } from "../../shared/comment-context.js";
import { getDb, schema } from "../db/index.js";

export const PLAN_REVIEW_RESOURCE = "plan";
export const PLAN_ANCHOR = "plan-anchor";

export const planCommentAnchorSchema = z.record(z.string(), z.unknown());

type PlanCommentRow = typeof schema.planComments.$inferSelect;
type PlanReader = Pick<ReturnType<typeof getDb>, "select">;

function storedAnchor(text: string | null): {
  anchor: Record<string, unknown> | null;
  unreadable: string | null;
} {
  if (!text) return { anchor: null, unreadable: null };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { anchor: null, unreadable: text };
  }
  const anchor = planCommentAnchorSchema.safeParse(parsed);
  return anchor.success
    ? { anchor: anchor.data, unreadable: null }
    : { anchor: null, unreadable: text };
}

export function planCommentCopy(
  row: PlanCommentRow,
  threadId: string,
): ReviewCommentCopy {
  const { anchor, unreadable } = storedAnchor(row.anchor);
  const { mentions, resolutionTarget } = planCommentRouting(row);
  const resolved = row.status === "resolved";
  return {
    id: row.id,
    threadId,
    parentCommentId: row.parentCommentId,
    surfaceId: row.sectionId,
    anchor,
    anchorKind: anchor === null ? null : PLAN_ANCHOR,
    anchorVersion: anchor === null ? null : 1,
    body: row.message,
    authorEmail: row.authorEmail,
    authorName: row.authorName,
    createdBy: row.createdBy,
    mentions,
    resolved,
    resolvedBy: resolved ? row.resolvedBy : null,
    resolvedAt: resolved ? row.resolvedAt : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    metadata: unreadable === null ? null : { anchorText: unreadable },
    kind: row.kind,
    resolutionTarget,
    consumedAt: row.consumedAt,
  };
}

function planSharing() {
  return {
    ownerEmail: schema.plans.ownerEmail,
    orgId: schema.plans.orgId,
    visibility: schema.plans.visibility,
  };
}

export async function planResource(
  db: PlanReader,
  planId: string,
): Promise<ReviewMirrorResource> {
  const plans = await db
    .select(planSharing())
    .from(schema.plans)
    .where(eq(schema.plans.id, planId))
    .limit(1)
    .for("share");
  if (plans.length === 0) throw new Error(`Plan ${planId} not found`);
  const [plan] = plans;
  return { resourceType: PLAN_REVIEW_RESOURCE, resourceId: planId, ...plan };
}

export async function deleteMirroredPlanComments(
  planId: string,
  ids: readonly string[] | "all",
  deletedBy?: string | null,
): Promise<void> {
  await deleteMirroredReviewComments(
    { resourceType: PLAN_REVIEW_RESOURCE, resourceId: planId },
    ids,
    deletedBy,
  );
}
