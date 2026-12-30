import { isAgentCaller } from "../action-caller.js";
import type {
  ReviewActorKind,
  ReviewComment,
  ReviewResourceAccess,
  ReviewResourceContext,
  ReviewStatusEntry,
} from "./types.js";

export function reviewAuthorNameFromContext(
  ctx: ReviewResourceContext | undefined,
): string | null {
  const value = ctx?.userName;
  if (typeof value !== "string") return null;
  const name = value.trim();
  if (!name || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name)) return null;
  return name;
}

/** Who a comment comes from: the agent, a signed-in person, or the system. */
export function reviewActorKindFromContext(
  ctx: ReviewResourceContext | undefined,
): ReviewActorKind {
  const caller = typeof ctx?.caller === "string" ? ctx.caller : "";
  if (isAgentCaller(caller)) {
    return "agent";
  }
  return ctx?.userEmail ? "human" : "system";
}

/**
 * Whose a reaction is, in lower case. The agent runs as the person it works
 * for, so its reactions are kept as `agent:<email>`, apart from theirs:
 * neither one's toggle can remove the other's.
 */
export function reviewReactionActor(
  ctx: ReviewResourceContext | undefined,
): string | null {
  const email = ctx?.userEmail?.trim().toLowerCase();
  if (!email) return null;
  return reviewActorKindFromContext(ctx) === "agent" ? `agent:${email}` : email;
}

export function shouldRedactReviewIdentity(
  ctx: ReviewResourceContext | undefined,
  access: Pick<ReviewResourceAccess, "role" | "visibility">,
): boolean {
  return (
    !ctx?.userEmail ||
    (access.visibility === "public" && access.role === "viewer")
  );
}

export function redactPublicReviewCommentIdentity(
  comment: ReviewComment,
): ReviewComment {
  const metadata = redactPublicReviewMetadata(comment.metadata);
  if (Array.isArray(metadata?.attachments)) {
    metadata.attachments = metadata.attachments.map((image: unknown) =>
      image && typeof image === "object" ? { ...image, name: "image" } : image,
    );
  }
  return {
    ...comment,
    authorEmail: null,
    authorName: safeReviewDisplayName(comment.authorName),
    mentions: comment.mentions.map((mention) => ({
      label: safeReviewDisplayName(mention.label) ?? "Mentioned user",
    })),
    ownerEmail: null,
    orgId: null,
    resolvedBy: null,
    deletedBy: null,
    metadata,
  };
}

export function redactPublicReviewStatusIdentity(
  status: ReviewStatusEntry | null,
): ReviewStatusEntry | null {
  return status
    ? {
        ...status,
        updatedBy: null,
        ownerEmail: null,
        orgId: null,
        metadata: redactPublicReviewMetadata(status.metadata),
      }
    : null;
}

function safeReviewDisplayName(
  value: string | null | undefined,
): string | null {
  const name = value?.trim();
  if (!name || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name)) {
    return null;
  }
  return name;
}

function redactPublicReviewMetadata(
  metadata: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (!metadata) {
    return null;
  }
  return Object.fromEntries(
    Object.entries(metadata).flatMap(([key, value]) =>
      /^(authorEmail|ownerEmail|orgId|updatedBy|resolvedBy|deletedBy|email|userEmail|userId)$/i.test(
        key,
      )
        ? []
        : [[key, redactPublicReviewMetadataValue(value)]],
    ),
  );
}

function redactPublicReviewMetadataValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactPublicReviewMetadataValue);
  }
  if (typeof value === "object" && value !== null) {
    return redactPublicReviewMetadata(value as Record<string, unknown>);
  }
  if (
    typeof value === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  ) {
    return null;
  }
  return value;
}
