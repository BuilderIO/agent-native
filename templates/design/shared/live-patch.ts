import type { SourceAnchor } from "./app-frames";

export type LivePatchState = "queued" | "building" | "missed";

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
