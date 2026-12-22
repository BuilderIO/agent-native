import type { CapturedElement, SourceAnchor } from "./app-frames";
import {
  isAnchored,
  nodeIdsAtAnchor,
  type PendingChange,
} from "./pending-changes";

export type LivePatchState = "queued" | "building" | "missed";

export type AppFramePreview = "not-in-preview" | "not-in-preview-width";

export interface LivePatch {
  id: string;
  nodeIds: string[];
  anchor: SourceAnchor;
  text?: string;
  property: string;
  value: string;
  state: LivePatchState;
}

export interface LivePatchSetMessage {
  type: "agent-native:live-patch-set";
  patches: LivePatch[];
}

export interface LivePatchResultMessage {
  type: "agent-native:live-patch-result";
  results: { id: string; matched: number }[];
}

const NON_CSS_PROPERTIES = new Set(["text", "variant"]);

export function livePatchesFor({
  changes,
  elementsByFrame,
  framesOnPage,
  stateOf,
}: {
  changes: readonly PendingChange[];
  elementsByFrame: Readonly<Record<string, Record<string, CapturedElement>>>;
  framesOnPage: ReadonlySet<string>;
  stateOf: (change: PendingChange) => LivePatchState;
}): LivePatch[] {
  const patches: LivePatch[] = [];
  for (const change of changes) {
    if (
      !isAnchored(change) ||
      change.inherited ||
      NON_CSS_PROPERTIES.has(change.property)
    )
      continue;
    if (!framesOnPage.has(change.frameId)) continue;
    const elements = elementsByFrame[change.frameId] ?? {};
    const nodeIds =
      typeof change.scope === "object"
        ? [change.nodeId]
        : nodeIdsAtAnchor(elements, change.anchor);
    for (const nodeId of nodeIds) {
      const text = elements[nodeId]?.text;
      patches.push({
        id: `${change.frameId}:${nodeId}:${change.property}`,
        nodeIds: [nodeId],
        anchor: change.anchor,
        ...(text !== undefined ? { text } : {}),
        property: change.property,
        value: change.after,
        state: stateOf(change),
      });
    }
  }
  return patches;
}
