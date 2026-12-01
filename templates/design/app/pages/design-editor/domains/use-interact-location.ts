import {
  readClientAppState,
  writeClientAppState,
} from "@agent-native/core/client/application-state";
import {
  INTERACT_LOCATION_KEY,
  parseInteractLocation,
  routeWithState,
  screenIdAtRoute,
  splitRouteState,
} from "@shared/interact-location";
import { useEffect, useRef } from "react";

interface Screen {
  id: string;
  url?: string;
}

export function useInteractLocation({
  enabled,
  designId,
  interactActive,
  activeScreenId,
  screens,
  liveRoutePathsByScreenId,
  setLiveRoutePath,
  focusScreen,
}: {
  enabled: boolean;
  designId: string | undefined;
  interactActive: boolean;
  activeScreenId: string | null;
  screens: readonly Screen[];
  liveRoutePathsByScreenId: Record<string, string>;
  setLiveRoutePath: (screenId: string, routePath: string) => void;
  focusScreen: (screenId: string) => void;
}) {
  const liveRoutesRef = useRef(liveRoutePathsByScreenId);
  liveRoutesRef.current = liveRoutePathsByScreenId;

  useEffect(() => {
    if (!enabled || !designId) return;
    let cancelled = false;
    readClientAppState(INTERACT_LOCATION_KEY)
      .then((value) => {
        const saved = parseInteractLocation(value, designId);
        if (cancelled || !saved || liveRoutesRef.current[saved.screenId])
          return;
        setLiveRoutePath(saved.screenId, routeWithState(saved));
      })
      .catch((error) =>
        console.warn("[design] could not restore the Interact location", error),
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
    writeClientAppState(INTERACT_LOCATION_KEY, {
      designId,
      screenId: activeScreenId,
      ...splitRouteState(routePath),
    }).catch((error) =>
      console.warn("[design] could not save the Interact location", error),
    );
  }, [enabled, designId, activeScreenId, routePath]);

  const wasInteractActive = useRef(interactActive);
  useEffect(() => {
    const leftInteract = wasInteractActive.current && !interactActive;
    wasInteractActive.current = interactActive;
    if (!enabled || !leftInteract || !activeScreenId || !routePath) return;
    const target = screenIdAtRoute(screens, routePath);
    if (!target || target === activeScreenId) return;
    const origin = screens.find((screen) => screen.id === activeScreenId);
    if (origin?.url && URL.canParse(origin.url)) {
      const url = new URL(origin.url);
      setLiveRoutePath(
        activeScreenId,
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
    focusScreen(target);
  }, [
    enabled,
    interactActive,
    activeScreenId,
    routePath,
    screens,
    setLiveRoutePath,
    focusScreen,
  ]);
}
