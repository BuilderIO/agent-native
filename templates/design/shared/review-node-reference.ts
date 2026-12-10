import { parseReviewAnchor } from "./review-anchor.js";

export type ReviewNodeStatus = "present" | "missing" | "unknown";

export interface ReviewNodeReference {
  targetNodeId: string | null;
  nodeName: string | null;
  nodeType: string | null;
  screenId: string | null;
  lastKnownPoint: { xPct: number; yPct: number } | null;
  nodeStatus: ReviewNodeStatus;
}

interface ReferenceSource {
  targetId?: string | null;
  anchor?: unknown;
  metadata?: unknown;
}

function metadataString(metadata: unknown, key: string): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return null;
  }
  const value = (metadata as Record<string, unknown>)[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function reviewNodeReference(
  source: ReferenceSource,
  nodeStatus: ReviewNodeStatus = "unknown",
  resolved?: { name?: string | null; type?: string | null },
): ReviewNodeReference {
  const anchor = parseReviewAnchor(source.anchor);
  const targetNodeId = anchor?.nodeId ?? null;
  return {
    targetNodeId,
    nodeName: targetNodeId
      ? (metadataString(source.metadata, "layerName") ?? resolved?.name ?? null)
      : null,
    nodeType: targetNodeId
      ? (metadataString(source.metadata, "tagName") ?? resolved?.type ?? null)
      : null,
    screenId: source.targetId ?? null,
    lastKnownPoint: anchor?.point ?? null,
    nodeStatus: targetNodeId ? nodeStatus : "unknown",
  };
}
