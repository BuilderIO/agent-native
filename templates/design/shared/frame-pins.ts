import type { CapturedElement } from "./app-frames.js";
import { parseReviewAnchor, type DesignReviewAnchor } from "./review-anchor.js";

export interface FrameElementIndex {
  byLocation: Map<string, Array<{ nodeId: string; copies: number }>>;
  files: Set<string>;
}

export type PinOnFrame =
  | { status: "on-frame"; anchor: Record<string, unknown> }
  | { status: "missing" }
  | { status: "unrelated" };

export const locationKey = (file: string, line: number, column: number) =>
  `${file}:${line}:${column}`;

export function indexFrameElements(
  elements: Record<string, CapturedElement>,
): FrameElementIndex {
  const byLocation: FrameElementIndex["byLocation"] = new Map();
  const files = new Set<string>();
  for (const [nodeId, element] of Object.entries(elements)) {
    const { file, line, column } = element.anchor;
    files.add(file);
    const key = locationKey(file, line, column);
    const entries = byLocation.get(key) ?? [];
    entries.push({ nodeId, copies: element.copies ?? 1 });
    byLocation.set(key, entries);
  }
  return { byLocation, files };
}

export function anchorOnFrame(
  anchor: unknown,
  index: FrameElementIndex,
): PinOnFrame {
  const parsed = parseReviewAnchor(anchor);
  const wanted = parsed?.sourceAnchor;
  if (!parsed || !wanted || !index.files.has(wanted.file)) {
    return { status: "unrelated" };
  }
  const matches =
    index.byLocation.get(
      locationKey(wanted.file, wanted.line, wanted.column),
    ) ?? [];
  const only = matches.length === 1 ? matches[0] : undefined;
  const match = only && only.copies <= 1 ? only : undefined;
  if (!match) return { status: "missing" };
  return { status: "on-frame", anchor: placedAnchor(parsed, match.nodeId) };
}

function placedAnchor(parsed: DesignReviewAnchor, nodeId: string) {
  return {
    nodeId,
    point: parsed.point,
    ...(parsed.relativePoint ? { relativePoint: parsed.relativePoint } : {}),
    sourceAnchor: parsed.sourceAnchor,
  };
}

export function anchorOnLiveNode(
  anchor: unknown,
  nodeIds: Readonly<Record<string, string>>,
): Record<string, unknown> | null {
  const parsed = parseReviewAnchor(anchor);
  const at = parsed?.sourceAnchor;
  const nodeId = at ? nodeIds[locationKey(at.file, at.line, at.column)] : null;
  return parsed && nodeId ? placedAnchor(parsed, nodeId) : null;
}

export function recordPinCode(
  anchor: DesignReviewAnchor,
  frameElements: Record<string, CapturedElement> | undefined,
  runId: string | null,
): DesignReviewAnchor {
  const element = anchor.nodeId ? frameElements?.[anchor.nodeId] : undefined;
  const sourceAnchor =
    anchor.sourceAnchor ??
    (element && (element.copies ?? 1) <= 1 ? element.anchor : undefined);
  if (!sourceAnchor) return anchor;
  return { ...anchor, sourceAnchor, ...(runId ? { captureRunId: runId } : {}) };
}
