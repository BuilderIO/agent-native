import { type FigNode, type Guid, guidKey } from "./fig-file-to-html.js";

const FRAME_LIKE_TYPES = new Set(["FRAME", "SYMBOL", "INSTANCE", "SECTION"]);
const IDENTITY = { m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: 0 };

/** Gives each loose layer a transparent frame of its own size, so it renders as a screen. */
export function wrapLooseLayers(
  nodeChanges: FigNode[],
  isLoose: (node: FigNode) => boolean,
): { nodeChanges: FigNode[]; wrapperKeys: Set<string> } {
  const wrapperKeys = new Set<string>();
  const sessionID =
    nodeChanges.reduce((max, n) => Math.max(max, n.guid?.sessionID ?? 0), 0) +
    1;
  const wrappers: FigNode[] = [];
  const patched = nodeChanges.map((n) => {
    if (!isLoose(n)) return n;
    const t = n.transform ?? IDENTITY;
    const w = n.size?.x ?? 0;
    const h = n.size?.y ?? 0;
    const corners = (
      [
        [0, 0],
        [w, 0],
        [0, h],
        [w, h],
      ] as Array<[number, number]>
    ).map(([x, y]) => ({
      x: t.m00 * x + t.m01 * y + t.m02,
      y: t.m10 * x + t.m11 * y + t.m12,
    }));
    const minX = Math.min(...corners.map((c) => c.x));
    const minY = Math.min(...corners.map((c) => c.y));
    const wrapperGuid: Guid = { sessionID, localID: wrappers.length };
    wrappers.push({
      guid: wrapperGuid,
      type: "FRAME",
      ...(n.name !== undefined ? { name: n.name } : {}),
      visible: true,
      opacity: 1,
      ...(n.parentIndex ? { parentIndex: n.parentIndex } : {}),
      size: {
        x: Math.max(...corners.map((c) => c.x)) - minX,
        y: Math.max(...corners.map((c) => c.y)) - minY,
      },
      transform: { m00: 1, m01: 0, m02: minX, m10: 0, m11: 1, m12: minY },
      fillPaints: [],
      frameMaskDisabled: true,
    });
    wrapperKeys.add(guidKey(wrapperGuid));
    return {
      ...n,
      parentIndex: { guid: wrapperGuid, position: "!" },
      transform: { ...t, m02: t.m02 - minX, m12: t.m12 - minY },
    };
  });
  return wrappers.length === 0
    ? { nodeChanges, wrapperKeys }
    : { nodeChanges: [...patched, ...wrappers], wrapperKeys };
}

/**
 * Frames the pictures that sit directly on a page or in a section. When the
 * pictures would push the file past `maxFrames` they stay loose, so the frames
 * still import and the pictures are reported as left out.
 */
export function wrapLoosePictures(
  nodeChanges: FigNode[],
  maxFrames: number,
): FigNode[] {
  const byKey = new Map(nodeChanges.map((n) => [guidKey(n.guid), n]));
  const onPage = new Map<string, boolean>();
  const isOnPage = (node: FigNode | undefined): boolean => {
    const path: string[] = [];
    let current = node;
    let result = false;
    while (current) {
      const key = guidKey(current.guid);
      const known = onPage.get(key);
      if (known !== undefined) {
        result = known;
        break;
      }
      onPage.set(key, false);
      path.push(key);
      if (current.type === "CANVAS") {
        result = !current.internalOnly;
        break;
      }
      if (current.type !== "SECTION" || current.visible === false) break;
      current = byKey.get(guidKey(current.parentIndex?.guid));
    }
    for (const key of path) onPage.set(key, result);
    return result;
  };
  const pictures = new Set<FigNode>();
  let frames = 0;
  for (const node of nodeChanges) {
    if (!node.type || node.visible === false || node.type === "SECTION")
      continue;
    if (!isOnPage(byKey.get(guidKey(node.parentIndex?.guid)))) continue;
    if (FRAME_LIKE_TYPES.has(node.type)) frames += 1;
    else if (
      node.fillPaints?.some(
        (paint) => paint.type === "IMAGE" && paint.visible !== false,
      )
    )
      pictures.add(node);
  }
  if (pictures.size === 0 || frames + pictures.size > maxFrames)
    return nodeChanges;
  return wrapLooseLayers(nodeChanges, (node) => pictures.has(node)).nodeChanges;
}
