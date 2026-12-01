import type { SourceAnchor } from "./app-frames.js";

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
  _frameHtml: string,
  _captureHtml: string,
): PendingChange[] {
  throw new Error("diffFrameAgainstCapture is not built yet");
}
