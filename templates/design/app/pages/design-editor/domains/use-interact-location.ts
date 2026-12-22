import {
  readClientAppState,
  writeClientAppState,
} from "@agent-native/core/client/application-state";
import { getBrowserTabId } from "@agent-native/core/client/hooks";
import {
  INTERACT_LOCATION_KEY,
  frameRoute,
  appFrameScope,
  parseInteractLocation,
  routeWithState,
  screenIdAtLocation,
  splitRouteState,
} from "@shared/interact-location";
import { useCallback, useEffect, useMemo, useRef } from "react";

const SAVE_DEBOUNCE_MS = 400;

export function interactLocationKey(browserTabId?: string): string {
  return browserTabId
    ? `${INTERACT_LOCATION_KEY}:${browserTabId}`
    : INTERACT_LOCATION_KEY;
}

export function useInteractLocation({
  enabled,
  designId,
  interactActive,
  activeScreenId,
  screens,
  screenMetadata,
  liveRoutePathsByScreenId,
  setLiveRoutePath,
  focusScreen,
}: {
  enabled: boolean;
  designId: string | undefined;
  interactActive: boolean;
  activeScreenId: string | null;
  screens: readonly { id: string; url?: string }[];
  screenMetadata: Record<string, unknown>;
  liveRoutePathsByScreenId: Record<string, string>;
  setLiveRoutePath: (screenId: string, routePath: string) => void;
  focusScreen: (screenId: string) => void;
}) {
  const liveRoutesRef = useRef(liveRoutePathsByScreenId);
  liveRoutesRef.current = liveRoutePathsByScreenId;

  const frames = useMemo(
    () =>
      screens.flatMap((screen) => {
        const route = frameRoute(screen, screenMetadata[screen.id]);
        return route ? [{ id: screen.id, ...route }] : [];
      }),
    [screens, screenMetadata],
  );

  const interactRoutePathFor = useCallback(
    (screenId: string) => {
      const live = liveRoutesRef.current[screenId];
      if (live) return live;
      const frame = frames.find((entry) => entry.id === screenId);
      return frame ? routeWithState(frame) : undefined;
    },
    [frames],
  );

  useEffect(() => {
    if (!enabled || !designId) return;
    let cancelled = false;
    readClientAppState(interactLocationKey(getBrowserTabId()))
      .then((value) => {
        if (cancelled || value == null) return;
        const saved = parseInteractLocation(value, designId);
        if (!saved) {
          console.warn(
            "[design] ignoring a malformed Interact location",
            value,
          );
          return;
        }
        if (liveRoutesRef.current[saved.screenId]) return;
        setLiveRoutePath(saved.screenId, routeWithState(saved));
      })
      .catch((error) =>
        console.warn("[design] could not read the Interact location", error),
      );
    return () => {
      cancelled = true;
    };
  }, [enabled, designId, setLiveRoutePath]);

  const routePath = activeScreenId
    ? liveRoutePathsByScreenId[activeScreenId]
    : undefined;
  useEffect(() => {
    if (!enabled || !designId || !activeScreenId || !routePath) return;
    const timer = setTimeout(() => {
      writeClientAppState(interactLocationKey(getBrowserTabId()), {
        designId,
        screenId: activeScreenId,
        ...splitRouteState(routePath),
      }).catch((error) =>
        console.warn("[design] could not save the Interact location", error),
      );
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [enabled, designId, activeScreenId, routePath]);

  const wasInteractActive = useRef(interactActive);
  useEffect(() => {
    const leftInteract = wasInteractActive.current && !interactActive;
    wasInteractActive.current = interactActive;
    if (!enabled || !leftInteract || !activeScreenId || !routePath) return;
    const target = screenIdAtLocation(frames, routePath);
    if (!target || target === activeScreenId) return;
    const origin = frames.find((frame) => frame.id === activeScreenId);
    if (origin) setLiveRoutePath(activeScreenId, routeWithState(origin));
    else
      console.warn(
        "[design] the frame Interact started from has no page of its own",
        activeScreenId,
      );
    focusScreen(target);
  }, [
    enabled,
    interactActive,
    activeScreenId,
    routePath,
    frames,
    setLiveRoutePath,
    focusScreen,
  ]);

  const capturedFrameAtPage = useMemo(
    () =>
      enabled && interactActive && routePath
        ? screenIdAtLocation(
            frames.filter((frame) => appFrameScope(screenMetadata[frame.id])),
            routePath,
          )
        : undefined,
    [enabled, interactActive, routePath, frames, screenMetadata],
  );

  return { interactRoutePathFor, capturedFrameAtPage };
}
