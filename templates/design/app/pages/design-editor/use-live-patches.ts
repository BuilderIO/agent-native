import type { AppFrameCapture } from "@shared/app-frames";
import { INTERACT_READY } from "@shared/interact-capture";
import { routeWithState } from "@shared/interact-location";
import { type AppFramePreview, livePatchesFor } from "@shared/live-patch";
import type { PendingChange } from "@shared/pending-changes";
import { useEffect, useMemo, useState } from "react";

import {
  interactFrameForMessage,
  interactFrameForScreen,
  isRunningAppScreen,
  postToInteractFrame,
} from "./interact-capture-frames";
import { useDesignBuildBatch } from "./use-design-build-batch";

type Capture = Pick<AppFrameCapture, "location"> & { sourceScreenId?: string };

const NO_PREVIEW: Readonly<Record<string, AppFramePreview>> = {};

export function useLivePatches({
  designId,
  enabled,
  files,
  changes,
  elementsByFrame,
  captureByFrame,
  liveRoutePaths,
}: {
  designId: string;
  enabled: boolean;
  files: readonly { id: string; sourceType?: string }[];
  changes: readonly PendingChange[];
  elementsByFrame: Readonly<Record<string, AppFrameCapture["elements"]>>;
  captureByFrame: Readonly<Record<string, Capture>>;
  liveRoutePaths: Readonly<Partial<Record<string, string>>>;
}): Readonly<Record<string, AppFramePreview>> {
  const { stateOf } = useDesignBuildBatch(designId, enabled);
  const runningScreenIds = useMemo(
    () => files.filter(isRunningAppScreen).map((file) => file.id),
    [files],
  );
  const soleRunningScreenId =
    runningScreenIds.length === 1 ? runningScreenIds[0] : undefined;
  const [readyCount, setReadyCount] = useState(0);
  const [previewByFrame, setPreviewByFrame] = useState(NO_PREVIEW);

  useEffect(() => {
    if (!enabled) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== INTERACT_READY) return;
      if (!interactFrameForMessage(event)) return;
      setReadyCount((count) => count + 1);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const observers = runningScreenIds.flatMap((screenId) => {
      const iframe = interactFrameForScreen(screenId);
      if (!iframe) return [];
      const observer = new ResizeObserver(() =>
        setReadyCount((count) => count + 1),
      );
      observer.observe(iframe);
      return [observer];
    });
    return () => {
      for (const observer of observers) observer.disconnect();
    };
  }, [enabled, runningScreenIds]);

  useEffect(() => {
    if (!enabled) return;
    const frame = requestAnimationFrame(() => {
      const previews: Record<string, AppFramePreview> = {};
      const framesByScreen = new Map<string, Set<string>>();
      for (const [frameId, capture] of Object.entries(captureByFrame)) {
        const screenId = capture.sourceScreenId ?? soleRunningScreenId;
        const iframe =
          screenId === undefined ? undefined : interactFrameForScreen(screenId);
        const route =
          screenId === undefined ? undefined : liveRoutePaths[screenId];
        if (
          screenId === undefined ||
          !iframe ||
          route === undefined ||
          routeWithState(capture.location) !== route
        ) {
          previews[frameId] = "not-in-preview";
        } else if (
          Math.abs(Math.round(iframe.clientWidth) - capture.location.width) > 1
        ) {
          previews[frameId] = "not-in-preview-width";
        } else {
          const frames = framesByScreen.get(screenId) ?? new Set<string>();
          frames.add(frameId);
          framesByScreen.set(screenId, frames);
        }
      }
      for (const screenId of runningScreenIds) {
        const iframe = interactFrameForScreen(screenId);
        if (!iframe) continue;
        postToInteractFrame(iframe, {
          type: "agent-native:live-patch-set",
          patches: livePatchesFor({
            changes,
            elementsByFrame,
            framesOnPage: framesByScreen.get(screenId) ?? new Set<string>(),
            stateOf,
          }),
        });
      }
      setPreviewByFrame((prev) =>
        JSON.stringify(prev) === JSON.stringify(previews) ? prev : previews,
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [
    enabled,
    runningScreenIds,
    soleRunningScreenId,
    changes,
    elementsByFrame,
    captureByFrame,
    liveRoutePaths,
    stateOf,
    readyCount,
  ]);

  return enabled ? previewByFrame : NO_PREVIEW;
}
