import type { CodeLayerTreeNode } from "@shared/code-layer";

export type SelectAllDecision =
  | { kind: "layers"; layerIds: string[] }
  | { kind: "screens" };

export type SelectAllFallback = "screens" | "top-level-layers";

export function explicitScreenTargetsAfterSelectAll(
  decision: SelectAllDecision,
  currentExplicitScreenIds: readonly string[],
): string[] {
  return decision.kind === "layers" ? [] : [...currentExplicitScreenIds];
}

function siblingIdsOf(
  nodes: readonly CodeLayerTreeNode[],
  layerId: string,
): string[] | null {
  if (nodes.some((node) => node.id === layerId)) {
    return nodes.map((node) => node.id);
  }
  for (const node of nodes) {
    const found = siblingIdsOf(node.children, layerId);
    if (found) return found;
  }
  return null;
}

export function runSelectAll(args: {
  tree: readonly CodeLayerTreeNode[];
  selectedLayerIds: readonly string[];
  nonLayerIds: ReadonlySet<string>;
  fallback: SelectAllFallback;
  excludedIds?: ReadonlySet<string>;
}): SelectAllDecision {
  const selectable = (ids: string[]) =>
    ids.filter((id) => !args.excludedIds?.has(id));
  const anchor = args.selectedLayerIds.find(
    (id) => id && !id.startsWith("__") && !args.nonLayerIds.has(id),
  );
  const siblings = selectable(
    (anchor ? siblingIdsOf(args.tree, anchor) : null) ?? [],
  );
  if (siblings.length > 0) {
    return { kind: "layers", layerIds: siblings };
  }
  if (args.fallback === "top-level-layers") {
    const topLevel = selectable(args.tree.map((node) => node.id));
    if (topLevel.length > 0) return { kind: "layers", layerIds: topLevel };
  }
  return { kind: "screens" };
}
