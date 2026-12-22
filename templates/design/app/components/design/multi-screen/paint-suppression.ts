import { getRotatedFrameAABB } from "@shared/canvas-math";

import type { OverscannedViewportBounds, ScreenCullTier } from "./culling";
import type { FrameGeometry } from "./types";

const SUPPRESSED_MARKER_ATTRIBUTE = "screenPaintSuppressed";

export interface ScreenPaintCandidate {
  id: string;
  geometry: FrameGeometry;
  tier: ScreenCullTier;
}

export interface ScreenPaintTarget {
  element: HTMLElement;
  screenId: string;
}

export function collectScreenPaintTargets(
  surface: HTMLElement | null,
): ScreenPaintTarget[] {
  if (!surface) return [];
  const targets: ScreenPaintTarget[] = [];
  surface
    .querySelectorAll<HTMLElement>("[data-screen-shell]")
    .forEach((element) => {
      const screenId = element.dataset.frameId;
      if (screenId) targets.push({ element, screenId });
    });
  return targets;
}

export function observeScreenPaintTargets(
  surface: HTMLElement | null,
  onChange: (targets: ScreenPaintTarget[]) => void,
): () => void {
  if (!surface) return () => {};

  const containsScreenPaintTarget = (node: Node) => {
    if (!(node instanceof Element)) return false;
    return (
      node.matches("[data-screen-shell]") ||
      node.querySelector("[data-screen-shell]") !== null
    );
  };
  const observer = new MutationObserver((records) => {
    let targetsMayHaveChanged = false;
    for (const record of records) {
      if (record.type === "attributes") {
        if (
          record.attributeName === "data-screen-shell" ||
          (record.target instanceof Element &&
            record.target.hasAttribute("data-screen-shell"))
        ) {
          targetsMayHaveChanged = true;
          break;
        }
        continue;
      }
      for (const node of record.addedNodes) {
        if (containsScreenPaintTarget(node)) {
          targetsMayHaveChanged = true;
          break;
        }
      }
      if (targetsMayHaveChanged) break;
      for (const node of record.removedNodes) {
        if (containsScreenPaintTarget(node)) {
          targetsMayHaveChanged = true;
          break;
        }
      }
      if (targetsMayHaveChanged) break;
    }
    if (targetsMayHaveChanged) {
      onChange(collectScreenPaintTargets(surface));
    }
  });

  onChange(collectScreenPaintTargets(surface));
  observer.observe(surface, {
    attributes: true,
    attributeFilter: ["data-frame-id", "data-screen-shell"],
    childList: true,
    subtree: true,
  });
  return () => observer.disconnect();
}

function outsetViewport(
  viewport: OverscannedViewportBounds,
  outset: number,
): OverscannedViewportBounds {
  if (outset === 0) return viewport;
  return {
    left: viewport.left - outset,
    top: viewport.top - outset,
    right: viewport.right + outset,
    bottom: viewport.bottom + outset,
  };
}

export function bindScreenPaintTargets(targets: readonly ScreenPaintTarget[]) {
  let previousCandidates: readonly ScreenPaintCandidate[] | undefined;
  const bindings = targets.map<
    ScreenPaintTarget & {
      suppressed: boolean;
      bounds: OverscannedViewportBounds | undefined;
      culled: boolean;
    }
  >(({ element, screenId }) => ({
    element,
    screenId,
    suppressed: element.dataset[SUPPRESSED_MARKER_ATTRIBUTE] === "true",
    bounds: undefined,
    culled: false,
  }));

  return function updateScreenPaintSuppression(
    candidates: readonly ScreenPaintCandidate[],
    liveViewport: OverscannedViewportBounds | null,
    nearbyViewport: OverscannedViewportBounds | null = liveViewport,
    shellOutset = 0,
    deferCullHide = false,
  ) {
    // Camera ticks reuse the same world-space bounds and never read from the
    // DOM. A new target snapshot picks up markers on existing wrappers.
    if (candidates !== previousCandidates) {
      previousCandidates = candidates;
      const candidatesById = new Map(candidates.map((c) => [c.id, c]));
      for (const binding of bindings) {
        const candidate = candidatesById.get(binding.screenId);
        binding.bounds =
          candidate && candidate.tier !== "visible"
            ? getRotatedFrameAABB(candidate.geometry)
            : undefined;
        binding.culled = candidate?.tier === "culled";
      }
    }

    const live = liveViewport && outsetViewport(liveViewport, shellOutset);
    const nearby = nearbyViewport
      ? outsetViewport(nearbyViewport, shellOutset)
      : live;
    for (const binding of bindings) {
      const { element, bounds, culled } = binding;
      const viewport = culled ? live : nearby;
      const suppress = Boolean(
        live &&
        viewport &&
        bounds &&
        !(
          bounds.right >= viewport.left &&
          bounds.left <= viewport.right &&
          bounds.bottom >= viewport.top &&
          bounds.top <= viewport.bottom
        ),
      );
      if (binding.suppressed === suppress) continue;
      if (suppress && culled && deferCullHide) continue;
      binding.suppressed = suppress;
      if (suppress) {
        element.dataset[SUPPRESSED_MARKER_ATTRIBUTE] = "true";
      } else {
        delete element.dataset[SUPPRESSED_MARKER_ATTRIBUTE];
      }
    }
  };
}
