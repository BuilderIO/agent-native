import type { CapturedElement } from "./app-frames.js";
import { parseReviewAnchor } from "./review-anchor.js";

export interface FrameElementIndex {
  byLocation: Map<string, Array<{ nodeId: string; copies: number }>>;
  files: Set<string>;
}

export type PinOnFrame =
  | { status: "on-frame"; anchor: Record<string, unknown> }
  | { status: "missing" }
  | { status: "unrelated" };

const locationKey = (file: string, line: number, column: number) =>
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
  const own = matches.find((match) => match.nodeId === parsed.nodeId);
  const only = matches.length === 1 ? matches[0] : undefined;
  const match = own ?? (only && only.copies <= 1 ? only : undefined);
  if (!match) return { status: "missing" };
  return {
    status: "on-frame",
    anchor: {
      nodeId: match.nodeId,
      point: parsed.point,
      ...(parsed.relativePoint ? { relativePoint: parsed.relativePoint } : {}),
      sourceAnchor: wanted,
    },
  };
}
