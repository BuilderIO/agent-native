import type { CapturedElement, SourceAnchor } from "./app-frames.js";
import { parseReviewAnchor } from "./review-anchor.js";

function sameLocation(a: SourceAnchor, b: SourceAnchor): boolean {
  return a.file === b.file && a.line === b.line && a.column === b.column;
}

export function anchorOnFrame(
  anchor: unknown,
  elements: Record<string, CapturedElement>,
): Record<string, unknown> | null {
  const parsed = parseReviewAnchor(anchor);
  const wanted = parsed?.sourceAnchor;
  if (!parsed || !wanted) return null;
  const matches = Object.entries(elements).filter(([, element]) =>
    sameLocation(element.anchor, wanted),
  );
  const own = matches.find(([nodeId]) => nodeId === parsed.nodeId);
  const match = own ?? (matches.length === 1 ? matches[0] : undefined);
  if (!match) return null;
  return {
    nodeId: match[0],
    point: parsed.point,
    ...(parsed.relativePoint ? { relativePoint: parsed.relativePoint } : {}),
    sourceAnchor: wanted,
  };
}
