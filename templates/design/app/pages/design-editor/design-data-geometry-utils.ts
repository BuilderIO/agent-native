import type { TweakDefinition } from "@shared/api";
import {
  nextCanvasFramePosition,
  parseCanvasFrameGeometryById,
  type CanvasResponsiveLayout,
  type CanvasFrameGeometryById,
} from "@shared/canvas-frames";
import { parseLayoutGridById, type LayoutGridById } from "@shared/layout-grid";
import { type TweakSelections } from "@shared/resolve-tweaks";

import { viewportSizeFromFrameGeometry } from "./data-operations";
import { frameGeometryEquals } from "./geometry-persistence";
import type { GeometryHistoryEntry } from "./history";
import type { AlignableRect, NodePositionPatch } from "./layout-operations";
import type { DesignData } from "./types";

export function isDesignData(
  data: DesignData | string | undefined,
): data is DesignData {
  return !!data && typeof data === "object" && Array.isArray(data.files);
}

export function areTweakSelectionsEqual(
  a: TweakSelections,
  b: TweakSelections,
): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key) => Object.is(a[key], b[key]));
}

export function buildAuthoritativeTweakSelections(
  tweaks: TweakDefinition[],
  persistedSelections: TweakSelections,
): TweakSelections {
  const selections: TweakSelections = {};
  for (const tweak of tweaks) {
    selections[tweak.id] =
      persistedSelections[tweak.id] !== undefined
        ? persistedSelections[tweak.id]
        : tweak.defaultValue;
  }
  for (const [key, value] of Object.entries(persistedSelections)) {
    if (/^--[-_a-zA-Z0-9]+$/.test(key)) {
      selections[key] = value;
    }
  }
  return selections;
}

export function parseDesignDataJson(
  data?: string | null,
): Record<string, unknown> {
  if (!data) return {};
  try {
    const parsed = JSON.parse(data);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
}

export function getDesignDataRecord(
  data: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  const value = data[key];
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function getCanvasFrameGeometry(
  data: Record<string, unknown>,
): CanvasFrameGeometryById {
  return parseCanvasFrameGeometryById(data.canvasFrames);
}

export function getLayoutGrids(data: Record<string, unknown>): LayoutGridById {
  return parseLayoutGridById(data.layoutGrids);
}

export function cloneCanvasFrameGeometry(
  geometryById: CanvasFrameGeometryById,
): CanvasFrameGeometryById {
  return Object.fromEntries(
    Object.entries(geometryById).map(([frameId, geometry]) => [
      frameId,
      { ...geometry },
    ]),
  );
}

export function moveFramesToRectPositions(
  before: CanvasFrameGeometryById,
  rects: ReadonlyArray<AlignableRect & { frame: { x: number; y: number } }>,
  positions: ReadonlyMap<string, NodePositionPatch>,
): CanvasFrameGeometryById {
  const after = cloneCanvasFrameGeometry(before);
  for (const rect of rects) {
    const position = positions.get(rect.id);
    if (!position) continue;
    const next = { ...after[rect.id] };
    if (position.x !== undefined) next.x = rect.frame.x + position.x - rect.x;
    if (position.y !== undefined) next.y = rect.frame.y + position.y - rect.y;
    after[rect.id] = next;
  }
  return after;
}

export function staleGeometryFrameIds(
  entry: GeometryHistoryEntry,
  live: CanvasFrameGeometryById,
  expected: CanvasFrameGeometryById,
): string[] {
  const touched = new Set<string>(
    [...Object.keys(entry.before), ...Object.keys(entry.after)].filter(
      (frameId) =>
        !frameGeometryEquals(entry.before[frameId], entry.after[frameId]),
    ),
  );
  const stale: string[] = [];
  for (const frameId of touched) {
    const expectedGeo = expected[frameId];
    const liveGeo = live[frameId];
    if (!expectedGeo) continue;
    if (!frameGeometryEquals(liveGeo, expectedGeo)) {
      stale.push(frameId);
    }
  }
  return stale;
}

export function nextLocalhostScreenPosition(
  framesById: CanvasFrameGeometryById,
  responsiveLayout?: CanvasResponsiveLayout,
): { x: number; y: number } {
  return nextCanvasFramePosition(framesById, undefined, { responsiveLayout });
}

export function viewportChangedFrameIds(
  before: CanvasFrameGeometryById,
  after: CanvasFrameGeometryById,
) {
  const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...ids].filter((frameId) => {
    const beforeSize = viewportSizeFromFrameGeometry(before[frameId]);
    const afterSize = viewportSizeFromFrameGeometry(after[frameId]);
    if (!beforeSize || !afterSize) return false;
    return (
      beforeSize.width !== afterSize.width ||
      beforeSize.height !== afterSize.height
    );
  });
}

export function frameHeightChangedIds(
  before: CanvasFrameGeometryById,
  after: CanvasFrameGeometryById,
) {
  const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...ids].filter((frameId) => {
    const beforeSize = viewportSizeFromFrameGeometry(before[frameId]);
    const afterSize = viewportSizeFromFrameGeometry(after[frameId]);
    return (
      beforeSize !== null &&
      afterSize !== null &&
      beforeSize.height !== afterSize.height
    );
  });
}
