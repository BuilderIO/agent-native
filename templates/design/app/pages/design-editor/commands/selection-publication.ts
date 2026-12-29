import { buildCodeLayerProjection } from "@shared/code-layer";
import type {
  CodeLayerNode,
  CodeLayerProjection,
  CodeLayerSource,
} from "@shared/code-layer";

import type { ApplyLocalContentUpdateResult } from "./apply-local-content-update";

export type AcceptedSourcePublication = Extract<
  ApplyLocalContentUpdateResult,
  { status: "accepted" }
>;

export function projectAcceptedSource(
  publication: AcceptedSourcePublication,
  source: CodeLayerSource,
): CodeLayerProjection {
  return buildCodeLayerProjection(publication.content, { source });
}

const uniqueNodesByProjection = new WeakMap<
  CodeLayerProjection,
  Map<string, CodeLayerNode | null>
>();

export function mapAcceptedSelectionNode(
  publication: AcceptedSourcePublication,
  acceptedProjection: CodeLayerProjection,
  submittedNode: CodeLayerNode | null | undefined,
): CodeLayerNode | null {
  if (!submittedNode) return null;
  const acceptedId = publication.nodeIdMap.get(submittedNode.id);
  if (!acceptedId) return null;
  let nodesByUniqueId = uniqueNodesByProjection.get(acceptedProjection);
  if (!nodesByUniqueId) {
    nodesByUniqueId = new Map();
    for (const node of acceptedProjection.nodes) {
      nodesByUniqueId.set(node.id, nodesByUniqueId.has(node.id) ? null : node);
    }
    uniqueNodesByProjection.set(acceptedProjection, nodesByUniqueId);
  }
  return nodesByUniqueId.get(acceptedId) ?? null;
}
