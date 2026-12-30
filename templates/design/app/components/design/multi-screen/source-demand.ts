import { OVERVIEW_SOURCE_LIMIT } from "@shared/overview-budgets";

import {
  isFrameWithinOverscannedViewport,
  OVERVIEW_LEGIBLE_SCREEN_PX,
  OVERVIEW_LIVE_SCREEN_BUDGET,
  OVERVIEW_STATIC_PREVIEW_BUDGET,
  orderByViewportDistance,
  type OverscannedViewportBounds,
} from "./culling";
import type { FrameGeometry } from "./types";

type ScreenIds = ReadonlySet<string>;

export interface SourceDemand {
  /**
   * Sources the editor holds: required, protected and legible live screens,
   * and screens painted on screen, which would blank if their source went.
   */
  pinned: string[];
  /** Sources for static previews, nearest the viewport first; evictable. */
  preview: string[];
  inView: string[];
}

/** Every screen that can paint at once: the live pool plus the static pool. */
export const SOURCE_PREVIEW_DEMAND_BUDGET = OVERVIEW_SOURCE_LIMIT;
const regularBudget =
  OVERVIEW_LIVE_SCREEN_BUDGET + OVERVIEW_STATIC_PREVIEW_BUDGET;

export function selectSourceDemand({
  frames,
  liveIds,
  protectedIds,
  zoom,
  requiredIds = new Set(),
  paintedIds = new Set(),
  viewport = null,
  overscannedViewport = viewport,
  previewBudget,
  previewOrder = "distance",
}: {
  frames: readonly {
    id: string;
    geometry: FrameGeometry;
  }[];
  liveIds: ScreenIds;
  protectedIds: ScreenIds;
  zoom: number;
  requiredIds?: ScreenIds;
  /** Screens showing a loaded preview or editor. */
  paintedIds?: ScreenIds;
  viewport?: OverscannedViewportBounds | null;
  /** Screens near the viewport, previewed after every on-screen one. */
  overscannedViewport?: OverscannedViewportBounds | null;
  previewBudget?: number;
  /**
   * `board` keeps board order within each band, so the list changes only as
   * screens cross the viewport, not as the camera moves.
   */
  previewOrder?: "distance" | "board" | "suspended";
}): SourceDemand {
  const protectedCandidates = [...protectedIds]
    .filter((id) => !requiredIds.has(id))
    .slice(0, OVERVIEW_LIVE_SCREEN_BUDGET);
  const protectedSet = new Set([...requiredIds, ...protectedCandidates]);
  const liveCandidates = frames.filter(
    (frame) =>
      !protectedSet.has(frame.id) &&
      liveIds.has(frame.id) &&
      frame.geometry.width * zoom >= OVERVIEW_LEGIBLE_SCREEN_PX,
  );
  const orderedLiveCandidates = viewport
    ? [
        ...liveCandidates.filter((frame) =>
          isFrameWithinOverscannedViewport(frame.geometry, viewport),
        ),
        ...liveCandidates.filter(
          (frame) =>
            !isFrameWithinOverscannedViewport(frame.geometry, viewport),
        ),
      ]
    : liveCandidates;
  const live = orderedLiveCandidates
    .slice(0, OVERVIEW_LIVE_SCREEN_BUDGET)
    .map((frame) => frame.id);
  if (previewOrder === "suspended") {
    return {
      pinned: [...new Set([...protectedSet, ...live, ...paintedIds])],
      preview: [],
      inView: [],
    };
  }
  if (!viewport)
    return { pinned: [...protectedSet, ...live], preview: [], inView: [] };
  const liveSet = new Set(live);
  const painted = frames
    .filter(
      (frame) =>
        paintedIds.has(frame.id) &&
        !protectedSet.has(frame.id) &&
        !liveSet.has(frame.id) &&
        isFrameWithinOverscannedViewport(frame.geometry, viewport),
    )
    .map((frame) => frame.id);
  const pinned = [...protectedSet, ...live, ...painted];
  const pinnedSet = new Set(pinned);
  const onScreen: (typeof frames)[number][] = [];
  const nearby: (typeof frames)[number][] = [];
  for (const frame of frames) {
    if (pinnedSet.has(frame.id)) continue;
    // Center distance alone ranks a tall on-screen screen behind short
    // off-screen ones, and the byte budget then sheds what is in view.
    if (isFrameWithinOverscannedViewport(frame.geometry, viewport)) {
      onScreen.push(frame);
    } else if (
      overscannedViewport &&
      isFrameWithinOverscannedViewport(frame.geometry, overscannedViewport)
    ) {
      nearby.push(frame);
    }
  }
  const order = (band: typeof frames) =>
    previewOrder === "board"
      ? band.map(({ id }) => id)
      : orderByViewportDistance(band, viewport);
  const onScreenIds = order(onScreen);
  const limit =
    previewBudget ??
    Math.min(
      SOURCE_PREVIEW_DEMAND_BUDGET,
      Math.max(regularBudget, onScreenIds.length),
    );
  const preview = [...onScreenIds, ...order(nearby)].slice(
    0,
    Math.max(0, Math.floor(limit)),
  );
  return {
    pinned,
    preview,
    inView: [...painted, ...onScreenIds.slice(0, preview.length)],
  };
}
