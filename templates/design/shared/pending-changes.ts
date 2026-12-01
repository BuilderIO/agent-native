import type { AppFrameCapture, SourceAnchor } from "./app-frames.js";

export interface PendingChange {
  frameId: string;
  nodeId: string;
  anchor: SourceAnchor;
  property: string;
  before: string;
  after: string;
  scope: "all-copies" | { copyIndex: number };
}

export function diffFrameAgainstCapture(
  _frame: { id: string; html: string },
  _capture: { html: string; elements: AppFrameCapture["elements"] },
): PendingChange[] {
  throw new Error("diffFrameAgainstCapture is not built yet");
}
